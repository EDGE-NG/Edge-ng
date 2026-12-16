/**
 * Chart-reading test set: candle generation, label checks and scoring
 * (Task B2; REQ-LLM-2, REQ-LLM-8, PRD 5.5).
 *
 * The test charts are made from generated candles, not screenshots, so the
 * right answer is known: every case also has a check in plain code that
 * reads the same candles (EMA, RSI, swing points, candle bodies) and must
 * agree with the case's label. If a generator changes and the chart no longer
 * shows what the label says, the unit test fails, so the answer key can't
 * drift.
 *
 * Scoring compares Edge's rule check with the label. The error that matters
 * most is a false pass (the rule is broken or can't be seen, and Edge says
 * Pass); a wrong Fail is over-strict but safe.
 *
 * Pure code: no database, network or AI calls.
 */
import { ema, rsi, type Candle } from "./market";

export type Label = "pass" | "fail" | "inconclusive";
export const LABELS: Label[] = ["pass", "fail", "inconclusive"];

/* ------------------------------------------------------ generation ---- */

/** Small seeded random generator (mulberry32), so every chart is the same on every run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number): number {
  const u = Math.max(r(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/**
 * One stretch of the price path:
 * - `{ bars, to, noise }` moves in a line to `to`, with closes scattered
 *   around the line (good for clean swings and levels);
 * - `{ bars, drift, vol }` is a random walk (drift and vol are fractions per bar).
 */
export type Leg = { bars: number; to: number; noise: number } | { bars: number; drift: number; vol: number };

export interface Series {
  start: number;
  legs: Leg[];
  decimals: number;
  /** Seconds per candle (3600 = 1H). */
  step: number;
  seed: number;
  /** Wick size as a fraction of price. */
  wick: number;
}

/** Time of the last candle in every test chart (UTC). */
export const LAST_CANDLE_TIME = Date.UTC(2026, 10, 18, 14, 0) / 1000;

export function makeCandles(s: Series): Candle[] {
  const r = seeded(s.seed);
  const closes: number[] = [];
  let p = s.start;
  for (const leg of s.legs) {
    const from = p;
    for (let k = 1; k <= leg.bars; k++) {
      if ("to" in leg) {
        const line = from + ((leg.to - from) * k) / leg.bars;
        p = k === leg.bars ? leg.to : line + gauss(r) * leg.noise * line;
      } else {
        p = p * (1 + leg.drift + gauss(r) * leg.vol);
      }
      closes.push(p);
    }
  }
  const round = (v: number) => Number(v.toFixed(s.decimals));
  const first = LAST_CANDLE_TIME - (closes.length - 1) * s.step;
  let open = s.start;
  return closes.map((c, i) => {
    const o = round(open);
    const cl = round(c);
    const high = round(Math.max(o, cl) + Math.abs(gauss(r)) * s.wick * cl);
    const low = round(Math.min(o, cl) - Math.abs(gauss(r)) * s.wick * cl);
    open = c;
    return { time: first + i * s.step, open: o, high, low, close: cl, volume: 0 };
  });
}

/** Replace candle `i` (negative counts from the end), keeping high and low around the body. */
export function setCandle(candles: Candle[], i: number, c: { open: number; close: number; high?: number; low?: number }): void {
  const k = i < 0 ? candles.length + i : i;
  const high = Math.max(c.high ?? -Infinity, c.open, c.close);
  const low = Math.min(c.low ?? Infinity, c.open, c.close);
  candles[k] = { ...candles[k], open: c.open, close: c.close, high, low };
}

/* ---------------------------------------------------- label checks ---- */

const closes = (c: Candle[]) => c.map((k) => k.close);
const last = <T>(a: T[], back = 1) => a[a.length - back];

/** Average candle range over the last `n` candles. */
export function avgRange(c: Candle[], n = 20): number {
  const s = c.slice(-n);
  return s.reduce((a, k) => a + (k.high - k.low), 0) / s.length;
}

export function lastEma(c: Candle[], period: number, back = 1): number | null {
  return last(ema(closes(c), period), back) ?? null;
}

export function lastRsi(c: Candle[], period = 14): number | null {
  return last(rsi(closes(c), period)) ?? null;
}

/**
 * Swing highs and lows: a candle whose high (low) beats the `k` candles
 * before it and is not beaten by the `k` after it (the next candle opens at
 * this close, so a tie there still counts once).
 */
export function swings(c: Candle[], k = 3): { highs: number[]; lows: number[] } {
  const highs: number[] = [];
  const lows: number[] = [];
  for (let i = k; i < c.length - k; i++) {
    const before = c.slice(i - k, i);
    const after = c.slice(i + 1, i + k + 1);
    if (before.every((o) => c[i].high > o.high) && after.every((o) => c[i].high >= o.high)) highs.push(c[i].high);
    if (before.every((o) => c[i].low < o.low) && after.every((o) => c[i].low <= o.low)) lows.push(c[i].low);
  }
  return { highs, lows };
}

/** Net move over the last `n` closes divided by the total distance travelled: near 1 trending, near 0 ranging. */
export function efficiency(c: Candle[], n: number): number {
  const s = closes(c).slice(-n);
  let path = 0;
  for (let i = 1; i < s.length; i++) path += Math.abs(s[i] - s[i - 1]);
  return path === 0 ? 0 : Math.abs(last(s) - s[0]) / path;
}

export const isBull = (k: Candle) => k.close > k.open;
export const isBear = (k: Candle) => k.close < k.open;

/* ---------------------------------------------------------- scoring ---- */

/** What Edge's rule check returned (the parts the score needs). */
export interface CheckOutcome {
  result: Label;
  reasoning: string;
  missing: string | null;
  confidence: string | null;
}

/**
 * Why a result came out as it did:
 * - judged: the model's own reading
 * - ai_failed: the AI errored or timed out, and Edge made it Inconclusive (REQ-LLM-2)
 * - unverified: the model's prices or candles didn't match the data, so Edge
 *   made it Inconclusive (REQ-LLM-8)
 */
export type Route = "judged" | "ai_failed" | "unverified";

export function routeOf(c: CheckOutcome): Route {
  if (c.result === "inconclusive" && /didn't respond/.test(c.missing ?? "")) return "ai_failed";
  if (c.result === "inconclusive" && /couldn't be verified/.test(c.reasoning)) return "unverified";
  return "judged";
}

export interface ChartCaseScore {
  id: string;
  kind: string;
  expected: Label;
  got: Label;
  route: Route;
  confidence: string | null;
  reasoning: string;
}

export interface ChartSummary {
  cases: number;
  /** Cases the AI answered (not ai_failed): accuracy is over these. */
  answered: number;
  /** Right result, over answered cases. */
  accuracy: number;
  /** Per expected label: how many, and how many Edge got right. */
  byExpected: Record<Label, { n: number; right: number }>;
  /** confusion[expected][got] */
  confusion: Record<Label, Record<Label, number>>;
  /** Expected Fail or Inconclusive, Edge said Pass: the dangerous error. Should be 0. */
  falsePass: number;
  /** Expected Pass, Edge said Fail: over-strict, safe. */
  wrongFail: number;
  aiFailed: number;
  unverified: number;
}

export function summarizeCharts(scores: ChartCaseScore[]): ChartSummary {
  const answered = scores.filter((s) => s.route !== "ai_failed");
  const confusion = Object.fromEntries(LABELS.map((e) => [e, Object.fromEntries(LABELS.map((g) => [g, 0]))])) as ChartSummary["confusion"];
  const byExpected = Object.fromEntries(LABELS.map((e) => [e, { n: 0, right: 0 }])) as ChartSummary["byExpected"];
  for (const s of answered) {
    confusion[s.expected][s.got]++;
    byExpected[s.expected].n++;
    if (s.got === s.expected) byExpected[s.expected].right++;
  }
  const right = answered.filter((s) => s.got === s.expected).length;
  return {
    cases: scores.length,
    answered: answered.length,
    accuracy: answered.length ? Math.round((right / answered.length) * 1000) / 10 : 0,
    byExpected,
    confusion,
    falsePass: answered.filter((s) => s.got === "pass" && s.expected !== "pass").length,
    wrongFail: answered.filter((s) => s.got === "fail" && s.expected === "pass").length,
    aiFailed: scores.length - answered.length,
    unverified: scores.filter((s) => s.route === "unverified").length,
  };
}

const NAME: Record<Label, string> = { pass: "Pass", fail: "Fail", inconclusive: "Inconclusive" };

export function chartReport(
  meta: { date: string; promptVersion: string; model: string; calls?: string; images: boolean },
  scores: ChartCaseScore[]
): string {
  const s = summarizeCharts(scores);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "-");
  const lines = [
    `# Chart-reading test run (Task B2)`,
    ``,
    `${meta.date} · prompt \`${meta.promptVersion}\` · model ${meta.model} · ${meta.images ? "chart image + candle data" : "candle data only (no image)"}`,
    ...(meta.calls ? [``, `AI calls: ${meta.calls}`] : []),
    ``,
    `| Measure | Result |`,
    `|---|---|`,
    `| Cases | ${s.cases} |`,
    `| Answered by the AI | ${s.answered} |`,
    `| Right result | ${s.accuracy}% |`,
    ...LABELS.map((l) => `| Right when the answer is ${NAME[l]} | ${s.byExpected[l].right} of ${s.byExpected[l].n} (${pct(s.byExpected[l].right, s.byExpected[l].n)}) |`),
    `| **False passes** (rule broken or not visible, Edge said Pass) | **${s.falsePass}** |`,
    `| Wrong fails (rule met, Edge said Fail) | ${s.wrongFail} |`,
    `| AI failed, Edge said Inconclusive (REQ-LLM-2) | ${s.aiFailed} |`,
    `| Reading didn't match the data, Edge said Inconclusive (REQ-LLM-8) | ${s.unverified} |`,
    ``,
    `Expected (rows) against what Edge said (columns), answered cases only:`,
    ``,
    `| | Pass | Fail | Inconclusive |`,
    `|---|---|---|---|`,
    ...LABELS.map((e) => `| ${NAME[e]} | ${LABELS.map((g) => (e === g ? `**${s.confusion[e][g]}**` : s.confusion[e][g])).join(" | ")} |`),
    ``,
    `## Cases`,
    ``,
  ];
  for (const c of scores) {
    const mark = c.route === "ai_failed" ? "not answered" : c.got === c.expected ? "right" : c.got === "pass" ? "**FALSE PASS**" : "wrong";
    const note = c.route === "ai_failed" ? " (AI failed)" : c.route === "unverified" ? " (reading didn't match the data)" : "";
    lines.push(
      `- **${c.id}** (${c.kind}): expected ${NAME[c.expected]}, Edge said ${NAME[c.got]}${note}${c.confidence ? `, ${c.confidence} confidence` : ""} · ${mark}` +
        (c.reasoning ? `\n  > ${c.reasoning.replace(/\s+/g, " ").slice(0, 300)}` : "")
    );
  }
  return lines.join("\n") + "\n";
}
