/** Workspace sessions: state for the live checklist panel, and frame processing. */
import { db, json, now, uuid } from "./db";
import { loadItems, type Rule } from "./edge-builder";
import { activeImages, saveFile } from "./evidence";
import {
  dataAgeSeconds,
  findInstrument,
  getCandles,
  indicatorsFromRules,
  MarketError,
  type IndicatorSpec,
  type Timeframe,
} from "./market";
import { prepareForModel } from "./model-images";
import {
  CHECK_STALE_MS,
  checkChartRule,
  evaluateSessionRule,
  FRAME_MAX_AGE_MS,
  latestChecks,
  normalizeTimeframe,
  parseRiskParams,
  ruleMode,
  saveCheck,
  ticketKey,
  type Check,
  type RiskParams,
  type RuleState,
  type Ticket,
} from "./workspace";

/** A workspace session. `edge_id` is the checklist it runs against. */
export interface SessionRow {
  id: string;
  user_id: string;
  edge_id: string;
  checklist_version_id: string;
  instrument: string;
  asset_class: string;
  platform: string | null;
  risk_params: unknown;
  started_at: string;
}

const SESSION_COLS = `id, user_id, checklist_id AS edge_id, checklist_version_id, instrument, asset_class,
  platform, risk_params, started_at`;

export async function getSession(id: string, userId: string): Promise<SessionRow | null> {
  return (
    (await db.one<SessionRow>(
      `SELECT ${SESSION_COLS} FROM workspace_sessions
       WHERE id = ? AND user_id = ? AND ended_at IS NULL AND kind = 'trade'`,
      id,
      userId
    )) ?? null
  );
}

/** The trader's open session, if any. */
export async function openSession(userId: string): Promise<SessionRow | null> {
  return (
    (await db.one<SessionRow>(
      `SELECT ${SESSION_COLS} FROM workspace_sessions
       WHERE user_id = ? AND ended_at IS NULL AND kind = 'trade' ORDER BY started_at DESC LIMIT 1`,
      userId
    )) ?? null
  );
}

export async function sessionRules(s: SessionRow): Promise<{ rules: Rule[]; risk: RiskParams; indicators: IndicatorSpec[] }> {
  const rules = await loadItems(s.checklist_version_id);
  const risk = json<RiskParams | null>(s.risk_params, null) ?? parseRiskParams(rules);
  return { rules, risk, indicators: indicatorsFromRules(rules.map((r) => r.text)) };
}

/**
 * Rule states for the panel / gate. Code rules need a ticket (else "unchecked");
 * session rules are checked from the clock right now.
 * `freshAfter` (epoch ms) is the gate's stricter cut-off: a chart check made
 * before it is stale and counts as unchecked (REQ-LLM-5). Without it, the
 * panel's display window applies. With `ticketKey`, a chart check made for a
 * different ticket (side, stop, target) is stale too.
 * The trader's own answers count for CHECK_STALE_MS.
 */
export async function ruleStates(
  s: SessionRow,
  codeChecks?: Map<string, Check>,
  opts: { freshAfter?: number; ticketKey?: string } = {}
): Promise<RuleState[]> {
  const { rules, risk } = await sessionRules(s);
  const latest = await latestChecks(s.id);
  const cutoff = opts.freshAfter ?? Date.now() - CHECK_STALE_MS;
  const answerCutoff = Date.now() - CHECK_STALE_MS;
  const at = new Date();
  return rules.map((rule) => {
    const mode = ruleMode(rule, risk);
    const check =
      mode === "code"
        ? codeChecks?.get(rule.item_key!) ?? null
        : mode === "session"
          ? evaluateSessionRule(rule, s.asset_class, at)
          : latest.get(rule.item_key!) ?? null;
    let stale = false;
    if (check && mode === "chart") {
      stale =
        Date.parse(check.checkedAt) < cutoff ||
        (opts.ticketKey !== undefined && (check.evidence?.ticketKey ?? "none") !== opts.ticketKey);
    }
    if (check && mode === "trader") stale = Date.parse(check.checkedAt) < answerCutoff;
    let status: RuleState["status"] = check ? check.result : "unchecked";
    // a trader rule is Yes (pass), No (fail) or not answered yet
    if (mode === "trader" && check?.result === "inconclusive") status = "unchecked";
    if (stale) status = "unchecked";
    return { rule, mode, check, status, stale };
  });
}

/** What the client panel shows. */
export async function sessionView(s: SessionRow) {
  const { risk, indicators } = await sessionRules(s);
  const states = await ruleStates(s);
  const examples = new Map<string, number>();
  for (const img of await activeImages(s.edge_id)) {
    if (img.confirmed) examples.set(img.item_key, (examples.get(img.item_key) ?? 0) + 1);
  }
  const edge = await db.one<{ name: string }>("SELECT name FROM checklists WHERE id = ?", s.edge_id);
  const version = await db.one<{ version_number: number }>(
    "SELECT version_number FROM checklist_versions WHERE id = ?",
    s.checklist_version_id
  );
  return {
    session: {
      id: s.id,
      edgeId: s.edge_id,
      edgeName: edge?.name ?? "My edge",
      versionNumber: version?.version_number ?? null,
      instrument: s.instrument,
      platform: s.platform,
    },
    risk,
    indicators,
    rules: states.map((st) => ({
      itemKey: st.rule.item_key,
      text: st.rule.text,
      category: st.rule.category,
      hardGate: st.rule.hard_gate,
      mode: st.mode,
      requiredTimeframe: st.rule.required_timeframe,
      timeframe: normalizeTimeframe(st.rule.required_timeframe),
      confirmedExamples: examples.get(st.rule.item_key!) ?? 0,
      status: st.status,
      stale: st.stale,
      check: st.check,
    })),
  };
}

export async function startSession(userId: string, edgeId: string, instrument: string, platform: string | null): Promise<SessionRow> {
  const edge = await db.one<{ id: string; active_version_id: string | null }>(
    "SELECT id, active_version_id FROM checklists WHERE id = ? AND user_id = ?",
    edgeId,
    userId
  );
  if (!edge?.active_version_id) throw new Error("no_active_checklist");
  const inst = findInstrument(instrument);
  if (!inst) throw new Error("unknown_instrument");
  const id = uuid();
  const rules = await loadItems(edge.active_version_id);
  await db.tx(async (t) => {
    // one open session per trader: a new instrument starts fresh (EC: instrument changed).
    // Background alert monitors keep their own 'monitor' sessions.
    await t.run(
      "UPDATE workspace_sessions SET ended_at = now() WHERE user_id = ? AND ended_at IS NULL AND kind = 'trade'",
      userId
    );
    await t.run(
      `INSERT INTO workspace_sessions (id, user_id, checklist_id, checklist_version_id, instrument, asset_class, platform, risk_params)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      userId,
      edgeId,
      edge.active_version_id,
      inst.symbol,
      inst.assetClass,
      platform,
      parseRiskParams(rules)
    );
  });
  return (await getSession(id, userId))!;
}

/**
 * A captured chart view: store it with the server's own candles (the
 * grounding snapshot), then re-check only the chart rules this view can
 * answer (REQ-LLM-6). Unchanged views reuse the last results.
 */
export async function processFrame(
  s: SessionRow,
  args: {
    timeframe: Timeframe;
    /** PNG from Edge's own chart (source A); null = candle data only (source B). */
    image: Buffer | null;
    visibleFrom?: number;
    visibleTo?: number;
    ticket?: Ticket | null;
    /** The ticket's entry is a pending / limit price (part of what the model saw). */
    pending?: boolean;
    force?: boolean;
    /** Reuse the last frame on this timeframe only if it is younger than this. */
    maxReuseMs?: number;
    /** Check only these rules (alert monitors check one timeframe's rules at a time). */
    ruleFilter?: (rule: Rule) => boolean;
    /**
     * Reuse within the same candle even if its price moved (the gate and the
     * warm-up: REQ-LLM-5 is about the check's age). Otherwise the price must
     * match exactly.
     */
    sameCandleOk?: boolean;
  }
): Promise<{ frameId: string; dataAge: number; reused: boolean }> {
  const inst = findInstrument(s.instrument)!;
  const candles = await getCandles(inst, args.timeframe, 300);
  const last = candles[candles.length - 1];
  const { rules, risk, indicators } = await sessionRules(s);
  const tKey = ticketKey(args.ticket, args.pending);

  // only the chart rules this timeframe can answer; the rest keep their last result
  const targets = rules.filter((r) => {
    if (ruleMode(r, risk) !== "chart") return false;
    if (args.ruleFilter && !args.ruleFilter(r)) return false;
    const need = normalizeTimeframe(r.required_timeframe);
    return !need || need === args.timeframe;
  });

  // skip unchanged frames (PRD 5.7 cost control), but only when the last
  // checks were made for this same ticket
  const prev = await db.one<{ id: string; captured_at: string; candles: unknown }>(
    `SELECT id, captured_at, candles FROM chart_frames
     WHERE session_id = ? AND timeframe = ? ORDER BY captured_at DESC LIMIT 1`,
    s.id,
    args.timeframe
  );
  if (!args.force && prev && Date.now() - Date.parse(prev.captured_at) < (args.maxReuseMs ?? 60_000)) {
    const prevLast = json<Array<{ time: number; close: number }>>(prev.candles, []).at(-1);
    if (prevLast && prevLast.time === last.time && (args.sameCandleOk || prevLast.close === last.close)) {
      const latest = await latestChecks(s.id);
      const sameTicket = targets.every((r) => (latest.get(r.item_key!)?.evidence?.ticketKey ?? "none") === tKey);
      if (sameTicket) return { frameId: prev.id, dataAge: dataAgeSeconds(candles, args.timeframe), reused: true };
    }
  }

  const frameId = uuid();
  const objectKey = args.image ? await saveFile(s.user_id, `frame-${frameId}`, "image/png", args.image, "frames") : null;
  const epoch = (v: number | undefined) => (v ? new Date(v * 1000).toISOString() : null);
  await db.run(
    `INSERT INTO chart_frames (id, user_id, session_id, instrument, timeframe, source, visible_from, visible_to,
       indicators, object_key, candles, data_as_of)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    frameId,
    s.user_id,
    s.id,
    s.instrument,
    args.timeframe,
    args.image ? "edge_chart" : "data_render", // PRD 5.4 source A (Edge's chart) or B (candles)
    epoch(args.visibleFrom),
    epoch(args.visibleTo),
    indicators,
    objectKey,
    candles.slice(-120),
    last.time
  );

  // downscale the live frame once for all rule checks (REQ-LLM-9); the stored
  // original above is kept for the audit snapshot
  const modelImage = args.image ? await prepareForModel(args.image, "image/png") : null;
  // the newest candle is still open until its period ends (dataAgeSeconds counts from that end)
  const lastForming = dataAgeSeconds(candles, args.timeframe) === 0;
  const checks = await Promise.all(
    targets.map((rule) =>
      checkChartRule({
        userId: s.user_id,
        edgeId: s.edge_id,
        rule,
        frame: { id: frameId, timeframe: args.timeframe, image: modelImage, candles, indicators, decimals: inst.decimals, market: inst.label, lastForming },
        ticket: args.ticket ?? null,
      })
    )
  );
  // remember which ticket each check was made for (see ticketKey)
  for (const c of checks) c.evidence = { ...(c.evidence ?? {}), ticketKey: tKey };
  await Promise.all(checks.map((c, i) => saveCheck(s, c, targets[i].hard_gate, "vision")));
  return { frameId, dataAge: dataAgeSeconds(candles, args.timeframe), reused: false };
}

/** A little under the cut-off, so a reused frame's checks are never already stale. */
const GATE_REUSE_MS = FRAME_MAX_AGE_MS - 3_000;
/**
 * The warm-up re-checks anything older than this, so that at the press of
 * Buy / Sell the checks are still inside GATE_REUSE_MS and the gate answers
 * in about a second instead of waiting for the model (decision, Daniel,
 * 2026-11-21). The page warms up every ~20 s while the trader is working on
 * a trade.
 */
export const WARM_REUSE_MS = 15_000;

/**
 * Fresh checks at the press of Buy / Sell (PRD 5.5 step 8, REQ-LLM-5), and
 * the same refresh ahead of time while the trader fills in the ticket.
 *
 * The view on screen is checked from its captured frame. Every hard-gate
 * chart rule that needs a different timeframe, and has no check younger than
 * FRAME_MAX_AGE_MS for this ticket, is re-checked from the server's own
 * candles for that timeframe (source B), so the trader does not have to click
 * through each timeframe again. A timeframe whose data cannot be loaded
 * leaves its rules unchecked, which the roll-up turns into Needs evidence,
 * never an approval.
 *
 * Returns the cut-off the roll-up must use, and any timeframes that failed.
 */
export async function refreshForGate(
  s: SessionRow,
  args: { timeframe: Timeframe; image: Buffer | null; ticket: Ticket | null; pending?: boolean; reuseMs?: number }
): Promise<{ freshAfter: number; failed: Array<{ timeframe: string; message: string }> }> {
  const freshAfter = Date.now() - FRAME_MAX_AGE_MS;
  const reuseMs = args.reuseMs ?? GATE_REUSE_MS;
  const tKey = ticketKey(args.ticket, args.pending);
  const frameArgs = { ticket: args.ticket, pending: args.pending, maxReuseMs: reuseMs, sameCandleOk: true };

  // 1. the view on screen (errors here are the caller's "cannot check")
  await processFrame(s, { timeframe: args.timeframe, image: args.image, ...frameArgs });

  // 2. hard-gate chart rules on other timeframes whose last check is too old,
  //    or was made for a different ticket
  const { rules, risk } = await sessionRules(s);
  const latest = await latestChecks(s.id);
  const needed = new Set<Timeframe>();
  const reuseAfter = Date.now() - reuseMs;
  for (const r of rules) {
    if (!r.hard_gate || ruleMode(r, risk) !== "chart") continue;
    const tf = normalizeTimeframe(r.required_timeframe);
    if (!tf || tf === args.timeframe) continue;
    const last = latest.get(r.item_key!);
    if (!last || Date.parse(last.checkedAt) < reuseAfter || (last.evidence?.ticketKey ?? "none") !== tKey) needed.add(tf);
  }

  const failed: Array<{ timeframe: string; message: string }> = [];
  await Promise.all(
    [...needed].map(async (tf) => {
      try {
        await processFrame(s, { timeframe: tf, image: null, ...frameArgs });
      } catch (err) {
        if (!(err instanceof MarketError)) console.error(`[gate] ${tf} re-check failed:`, err);
        failed.push({
          timeframe: tf,
          message: err instanceof MarketError ? err.message : "Edge couldn't load this timeframe.",
        });
      }
    })
  );
  return { freshAfter, failed };
}

/**
 * The trader's answer for a rule only they can judge (EC-P6): "yes" (met),
 * "no" (not met: a hard gate then fails) or "clear" (unanswered again).
 */
export async function confirmByTrader(s: SessionRow, itemKey: string, answer: "yes" | "no" | "clear"): Promise<boolean> {
  const { rules, risk } = await sessionRules(s);
  const rule = rules.find((r) => r.item_key === itemKey);
  if (!rule || ruleMode(rule, risk) !== "trader") return false;
  await saveCheck(
    s,
    {
      itemKey,
      result: answer === "yes" ? "pass" : answer === "no" ? "fail" : "inconclusive",
      observed: "",
      reasoning: answer === "yes" ? "You confirmed this is met." : answer === "no" ? "You said this isn't met." : "Not answered yet.",
      confidence: null,
      missing: answer === "clear" ? "your answer" : null,
      source: "trader",
      timeframe: null,
      frameId: null,
      evidence: null,
      checkedAt: now(),
    },
    rule.hard_gate
  );
  return true;
}

/** Trades the trader confirmed placing today (UTC), for "max N trades a day". */
export async function tradesToday(userId: string): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const row = await db.one<{ n: number }>(
    `SELECT COUNT(*) AS n FROM gate_decisions d JOIN trade_intents i ON i.id = d.intent_id
     WHERE i.user_id = ? AND d.resolution = 'placed' AND d.resolved_at >= ?`,
    userId,
    start.toISOString()
  );
  return row?.n ?? 0;
}
