/**
 * The Checklist page (Task D1, Figma 41 and 42; PRD 4.1, 4.2): each
 * checklist's active version, grouped by Context, Entry, Confirmation and
 * Risk, with each rule's Hard gate or Preference tag, its examples, and how
 * Edge checks it. Drafts waiting for approval are counted.
 *
 * Read only. The "how Edge checks it" line comes from code, from the same
 * rule modes the gate uses (lib/workspace.ts ruleMode), so the page never
 * claims a check the gate doesn't make. Chart rules show the reading the
 * trader confirmed on an example (PR-EV-3).
 */
import { db } from "./db";
import { fingerprint, type Category, type Rule } from "./edge-builder";
import { SESSIONS, sessionsInRule } from "./sessions";
import { parseRiskParams, ruleMode, type RuleMode } from "./workspace";

export interface RuleView {
  itemKey: string;
  category: Category;
  text: string;
  hardGate: boolean;
  mode: RuleMode;
  /** The trader's own words the rule came from (REQ-LLM-3). */
  yourWords: string | null;
  /** Active examples (uploaded, read or confirmed), out of 6. */
  examples: number;
  /** Examples whose reading the trader confirmed. */
  confirmed: number;
  /** Chart rules need one confirmed example; the others are ready as they are. */
  ready: boolean;
  /** How Edge checks it, in one sentence. */
  reads: string;
}

/** A draft rule compared with the active version (Figma 46: Changed / New). */
export interface DraftRuleView {
  id: string;
  itemKey: string;
  category: Category;
  text: string;
  hardGate: boolean;
  change: "same" | "changed" | "new";
  /** The rule in the active version, for Changed and unchanged rules (Figma 47). */
  before: { text: string; hardGate: boolean; category: Category } | null;
  /** Chart rules need one confirmed example; other rules are ready as they are. */
  ready: boolean;
}

/** The open draft, as the Checklist page edits it (Task D2, Figma 45 and 46). */
export interface DraftView {
  versionId: string;
  versionNumber: number;
  rules: DraftRuleView[];
  /** Rules in the active version that the draft no longer has. */
  removed: { itemKey: string; text: string; hardGate: boolean; category: Category }[];
  counts: { changed: number; added: number; removed: number };
}

export interface ChecklistView {
  id: string;
  name: string;
  active: { versionId: string; versionNumber: number; approvedAt: string | null } | null;
  /** Drafts newer than the active version, waiting for approval. */
  drafts: { versionId: string; versionNumber: number }[];
  /** The conversation the checklist was built in, if it still exists. */
  chatId: string | null;
  rules: RuleView[];
  readiness: { ready: number; total: number };
  /** The newest open draft, changed or not (approval always starts one). */
  draft: DraftView | null;
}

export interface ExampleCount {
  item_key: string;
  status: string;
}

function sessionLine(text: string): string | null {
  const s = sessionsInRule(text);
  if (!s) return null;
  if (s.overlap) return "Edge checks the clock: London and New York must both be open.";
  const defs = SESSIONS.filter((d) => s.keys.includes(d.key));
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const hours = defs.map((d) => `${d.name} ${hh(d.open)} to ${hh(d.close)} ${d.city} time`);
  return `Edge checks the clock: ${hours.join(", or ")}.`;
}

/** One sentence on how Edge checks a rule, from the gate's own rule mode. */
export function readsLine(rule: Rule, mode: RuleMode, confirmedReading: string | null): string {
  switch (mode) {
    case "code":
      return "Checked from the numbers on your trade ticket.";
    case "session":
      return sessionLine(rule.text) ?? "Edge checks the clock against public session hours.";
    case "trader":
      return "You confirm this yourself before each trade.";
    case "chart":
      return confirmedReading ?? "Add an example so Edge knows what this looks like on your chart.";
  }
}

/** The first confirmed reading in a rule card's summary ("- reading\n- reading"). */
export function firstReading(summary: string | null | undefined): string | null {
  const line = summary
    ?.split("\n")
    .map((l) => l.replace(/^\s*-\s*/, "").trim())
    .find(Boolean);
  return line || null;
}

/** Turn a version's rules and their examples into what the page shows. */
export function buildRuleViews(rules: Rule[], examples: ExampleCount[], cards: Map<string, string | null>): RuleView[] {
  const risk = parseRiskParams(rules);
  return rules.map((r) => {
    const key = r.item_key ?? r.id ?? r.text;
    const mine = examples.filter((e) => e.item_key === key);
    const confirmed = mine.filter((e) => e.status === "confirmed").length;
    const mode = ruleMode(r, risk);
    return {
      itemKey: key,
      category: r.category,
      text: r.text,
      hardGate: r.hard_gate,
      mode,
      yourWords: r.source_span,
      examples: mine.length,
      confirmed,
      ready: mode !== "chart" || confirmed > 0,
      reads: readsLine(r, mode, firstReading(cards.get(key))),
    };
  });
}

type RuleShape = Pick<ItemRow, "category" | "title" | "severity" | "assessability" | "required_timeframe">;
const asRules = (rows: RuleShape[]): Rule[] =>
  rows.map((r) => ({
    category: r.category,
    text: r.title,
    hard_gate: true, // every rule is a hard gate
    assessability: r.assessability,
    required_timeframe: r.required_timeframe,
    source_span: null,
  }));

/**
 * Approving a version starts the next draft as an exact copy of it (lib/edge-builder.ts
 * approveDraft), so a draft only counts as waiting once its rules differ from the active
 * version's: added, removed, reworded, reordered or retagged. Same test as the chat's
 * "unapproved changes" (fingerprint), so the two never disagree.
 */
export function draftChanged(active: RuleShape[], draft: RuleShape[]): boolean {
  return fingerprint(asRules(active)) !== fingerprint(asRules(draft));
}

const sameRule = (a: Rule, b: Rule) => fingerprint([a]) === fingerprint([b]);

/**
 * Compare a draft with the active version rule by rule. Rules keep their key
 * across versions (lib/edge-builder.ts carryKeys), so a key the active version
 * has is Changed or unchanged, and a key it lacks is New.
 */
export function compareDraft(
  active: Rule[],
  draft: (Rule & { id: string })[],
  ready: (itemKey: string) => boolean = () => true
): Pick<DraftView, "rules" | "removed" | "counts"> {
  const byKey = new Map(active.map((r) => [r.item_key, r]));
  const rules: DraftRuleView[] = draft.map((r) => {
    const before = r.item_key ? byKey.get(r.item_key) : undefined;
    const itemKey = r.item_key ?? r.id;
    return {
      id: r.id,
      itemKey,
      category: r.category,
      text: r.text,
      hardGate: r.hard_gate,
      change: !before ? "new" : sameRule(before, r) ? "same" : "changed",
      before: before ? { text: before.text, hardGate: before.hard_gate, category: before.category } : null,
      ready: ready(itemKey),
    };
  });
  const kept = new Set(draft.map((r) => r.item_key));
  const removed = active
    .filter((r) => !kept.has(r.item_key))
    .map((r) => ({ itemKey: r.item_key ?? r.text, text: r.text, hardGate: r.hard_gate, category: r.category }));
  return {
    rules,
    removed,
    counts: {
      changed: rules.filter((r) => r.change === "changed").length,
      added: rules.filter((r) => r.change === "new").length,
      removed: removed.length,
    },
  };
}

/* ------------------------------------------------------------- loading --- */

interface ItemRow {
  id: string;
  item_key: string;
  category: Category;
  title: string;
  severity: string;
  assessability: Rule["assessability"];
  required_timeframe: string | null;
  source_span: string | null;
}

async function loadOne(
  userId: string,
  c: { id: string; name: string; active_version_id: string | null; version_number: number | null; approved_at: string | null; chat_id: string | null },
  drafts: { id: string; checklist_id: string; version_number: number }[]
): Promise<ChecklistView> {
  const newer = drafts.filter((d) => d.checklist_id === c.id && (c.version_number == null || d.version_number > c.version_number));
  const itemsOf = (versionId: string) =>
    db.all<ItemRow>(
      `SELECT id, item_key, category, title, severity, assessability, required_timeframe, source_span
       FROM checklist_items WHERE version_id = ? AND user_id = ? ORDER BY position`,
      versionId,
      userId
    );
  const base = {
    id: c.id,
    name: c.name,
    active: c.active_version_id && c.version_number != null ? { versionId: c.active_version_id, versionNumber: c.version_number, approvedAt: c.approved_at } : null,
    chatId: c.chat_id,
  };
  const all = newer.map((d) => ({ versionId: d.id, versionNumber: d.version_number }));
  if (!c.active_version_id) return { ...base, drafts: all, rules: [], readiness: { ready: 0, total: 0 }, draft: null };

  const [items, examples, cards, draftItems] = await Promise.all([
    itemsOf(c.active_version_id),
    db.all<ExampleCount>(
      `SELECT item_key, status FROM evidence_images
       WHERE checklist_id = ? AND user_id = ? AND status IN ('uploaded','interpreted','confirmed')`,
      c.id,
      userId
    ),
    db.all<{ item_key: string; valid_summary: string | null }>(
      `SELECT DISTINCT ON (item_key) item_key, valid_summary FROM rule_cards
       WHERE checklist_id = ? AND user_id = ? ORDER BY item_key, card_version DESC`,
      c.id,
      userId
    ),
    Promise.all(newer.map((d) => itemsOf(d.id))),
  ]);
  const waiting = newer
    .filter((_, i) => draftChanged(items, draftItems[i]))
    .map((d) => ({ versionId: d.id, versionNumber: d.version_number }));
  const toRule = (r: ItemRow) => ({
    id: r.id,
    item_key: r.item_key,
    category: r.category,
    text: r.title,
    hard_gate: true, // every rule is a hard gate
    assessability: r.assessability,
    required_timeframe: r.required_timeframe,
    source_span: r.source_span,
  });
  const rules: Rule[] = items.map(toRule);
  const last = newer.length - 1;
  const cardMap = new Map(cards.map((k) => [k.item_key, k.valid_summary]));
  let draft: DraftView | null = null;
  if (last >= 0) {
    const draftRules = draftItems[last].map(toRule);
    // Examples attach to the rule key, so a draft rule is ready the same way the gate sees it.
    const readyByKey = new Map(buildRuleViews(draftRules, examples, cardMap).map((v) => [v.itemKey, v.ready]));
    draft = {
      versionId: newer[last].id,
      versionNumber: newer[last].version_number,
      ...compareDraft(rules, draftRules, (k) => readyByKey.get(k) ?? true),
    };
  }
  const views = buildRuleViews(rules, examples, cardMap);
  return { ...base, drafts: waiting, rules: views, readiness: { ready: views.filter((v) => v.ready).length, total: views.length }, draft };
}

/** Every checklist the trader has, most recently changed first. */
export async function loadChecklists(userId: string): Promise<ChecklistView[]> {
  const [lists, drafts] = await Promise.all([
    db.all<{ id: string; name: string; active_version_id: string | null; version_number: number | null; approved_at: string | null; chat_id: string | null }>(
      `SELECT c.id, c.name, c.active_version_id, v.version_number, v.approved_at,
              (SELECT ch.id FROM chats ch WHERE ch.checklist_id = c.id AND ch.user_id = c.user_id AND ch.deleted_at IS NULL
               ORDER BY ch.updated_at DESC LIMIT 1) AS chat_id
       FROM checklists c
       LEFT JOIN checklist_versions v ON v.id = c.active_version_id AND v.user_id = c.user_id
       WHERE c.user_id = ? AND c.deleted_at IS NULL AND c.status = 'active'
       ORDER BY c.updated_at DESC`,
      userId
    ),
    db.all<{ id: string; checklist_id: string; version_number: number }>(
      `SELECT id, checklist_id, version_number FROM checklist_versions
       WHERE user_id = ? AND status = 'draft' ORDER BY version_number`,
      userId
    ),
  ]);
  return Promise.all(lists.map((c) => loadOne(userId, c, drafts)));
}
