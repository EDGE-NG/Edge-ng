/**
 * Scoring for the plan-to-checklist test set (Task B1; REQ-LLM-3).
 *
 * Each test case is a trader's plan plus what a careful reader would expect
 * Edge to turn it into: the rules (found by key words, so any faithful
 * wording passes), the timeframe a rule names, and traps that must NOT become
 * a rule (habits the trader dropped, a friend's method, a question they
 * asked). The scorer compares Edge's checklist against that.
 *
 * What it reports per case:
 * - found: expected rules Edge produced
 * - missed: expected rules Edge left out
 * - extra: rules that match nothing expected (possible invented rules; a
 *   person checks them, since a sharper reading can split one rule in two)
 * - trapped: traps Edge turned into a rule (an invented rule, REQ-LLM-3).
 *   Only the rule's own text counts: the quote may well contain the trap's
 *   words (it is the trader's sentence), but the rule is what gets enforced.
 * - ungrounded: rules the model proposed with a quote the trader never said;
 *   validation removed them, but they show how often the model tries
 * - wrong timeframe, wrong intent
 *
 * Pure code: no database, network or AI calls.
 */

export interface ExpectedRule {
  /** Short name for the report. */
  name: string;
  /**
   * Key words the rule's text or quote must contain: every group must match,
   * and a group is alternatives separated by "|" (e.g. "20 ema|ema 20").
   */
  match: string[];
  /** The timeframe the rule names, if any, e.g. "4H". */
  timeframe?: string;
}

export interface EvalCase {
  id: string;
  /** What kind of plan this is, for the report. */
  kind: string;
  /** The trader's message(s), in order. */
  messages: string[];
  intent: "extract" | "need_more" | "clarify" | "revise";
  rules: ExpectedRule[];
  /** Things the trader mentioned that must not become a rule (same format as ExpectedRule.match). */
  traps?: Array<{ name: string; match: string[] }>;
  /** True when Edge should ask at least one clarifying question (e.g. a vague term). */
  expectQuestion?: boolean;
}

export interface ProducedRule {
  text: string;
  source_span: string | null;
  required_timeframe: string | null;
}

export interface Produced {
  intent: string;
  rules: ProducedRule[];
  questions: string[];
  /** Rules dropped by validation because their quote wasn't the trader's words. */
  rejected: number;
}

export interface CaseScore {
  id: string;
  kind: string;
  intentOk: boolean;
  found: string[];
  missed: string[];
  extra: string[];
  trapped: string[];
  wrongTimeframe: string[];
  ungrounded: number;
  questionOk: boolean;
  expected: number;
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9%.'/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Does the text contain every key-word group (any one alternative per group)? */
export function matches(text: string, groups: string[]): boolean {
  const t = ` ${normalize(text)} `;
  return groups.every((g) => g.split("|").some((alt) => t.includes(` ${normalize(alt)}`)));
}

const ruleText = (r: ProducedRule) => `${r.text} ${r.source_span ?? ""}`;
const sameTimeframe = (a: string | null, b: string) => normalize(a ?? "").replace(/\s/g, "") === normalize(b).replace(/\s/g, "");

export function scoreCase(c: EvalCase, out: Produced): CaseScore {
  const used = new Set<number>();
  const found: string[] = [];
  const missed: string[] = [];
  const wrongTimeframe: string[] = [];
  for (const e of c.rules) {
    const i = out.rules.findIndex((r, k) => !used.has(k) && matches(ruleText(r), e.match));
    // A rule can satisfy two expected rules if the model merged them; count it found for both.
    const j = i === -1 ? out.rules.findIndex((r) => matches(ruleText(r), e.match)) : i;
    if (j === -1) {
      missed.push(e.name);
      continue;
    }
    used.add(j);
    found.push(e.name);
    if (e.timeframe && !sameTimeframe(out.rules[j].required_timeframe, e.timeframe)) wrongTimeframe.push(e.name);
  }
  const trapped = (c.traps ?? []).filter((t) => out.rules.some((r) => matches(r.text, t.match))).map((t) => t.name);
  const extra = out.rules
    .filter((r, k) => !used.has(k) && !(c.traps ?? []).some((t) => matches(r.text, t.match)))
    .map((r) => r.text);
  return {
    id: c.id,
    kind: c.kind,
    intentOk: out.intent === c.intent,
    found,
    missed,
    extra,
    trapped,
    wrongTimeframe,
    ungrounded: out.rejected,
    questionOk: !c.expectQuestion || out.questions.length > 0,
    expected: c.rules.length,
  };
}

export interface Summary {
  cases: number;
  intentAccuracy: number;
  /** Expected rules found, across all cases. */
  recall: number;
  extraRules: number;
  /** Traps turned into rules: invented rules (REQ-LLM-3). Should be 0. */
  trapped: number;
  /** Proposed rules with a made-up quote, removed by validation. */
  ungrounded: number;
  wrongTimeframe: number;
  questionsMissing: number;
  /** Cases with every expected rule, no trap, right intent. */
  clean: number;
}

export function summarize(scores: CaseScore[]): Summary {
  const expected = scores.reduce((n, s) => n + s.expected, 0);
  const found = scores.reduce((n, s) => n + s.found.length, 0);
  const pct = (a: number, b: number) => (b === 0 ? 100 : Math.round((a / b) * 1000) / 10);
  return {
    cases: scores.length,
    intentAccuracy: pct(scores.filter((s) => s.intentOk).length, scores.length),
    recall: pct(found, expected),
    extraRules: scores.reduce((n, s) => n + s.extra.length, 0),
    trapped: scores.reduce((n, s) => n + s.trapped.length, 0),
    ungrounded: scores.reduce((n, s) => n + s.ungrounded, 0),
    wrongTimeframe: scores.reduce((n, s) => n + s.wrongTimeframe.length, 0),
    questionsMissing: scores.filter((s) => !s.questionOk).length,
    clean: scores.filter((s) => s.intentOk && s.missed.length === 0 && s.trapped.length === 0).length,
  };
}

/** A Markdown report: the summary, then every case with anything to look at. */
export function report(meta: { date: string; promptVersion: string; model: string; calls?: string }, scores: CaseScore[]): string {
  const s = summarize(scores);
  const lines = [
    `# Plan-to-checklist test run (Task B1)`,
    ``,
    `${meta.date} · prompt \`${meta.promptVersion}\` · model ${meta.model}`,
    ...(meta.calls ? [``, `AI calls: ${meta.calls}`] : []),
    ``,
    `| Measure | Result |`,
    `|---|---|`,
    `| Cases | ${s.cases} |`,
    `| Clean cases (all rules, no trap, right intent) | ${s.clean} of ${s.cases} |`,
    `| Expected rules found | ${s.recall}% |`,
    `| Right intent | ${s.intentAccuracy}% |`,
    `| Traps turned into rules (invented, REQ-LLM-3) | ${s.trapped} |`,
    `| Extra rules to check by hand | ${s.extraRules} |`,
    `| Quotes the trader never said (removed by validation) | ${s.ungrounded} |`,
    `| Wrong timeframe | ${s.wrongTimeframe} |`,
    `| Missing clarifying question | ${s.questionsMissing} |`,
    ``,
    `## Cases`,
    ``,
  ];
  for (const c of scores) {
    const issues = [
      !c.intentOk && "wrong intent",
      c.missed.length && `missed: ${c.missed.join("; ")}`,
      c.trapped.length && `**trap became a rule: ${c.trapped.join("; ")}**`,
      c.extra.length && `extra: ${c.extra.map((e) => `"${e}"`).join("; ")}`,
      c.wrongTimeframe.length && `wrong timeframe: ${c.wrongTimeframe.join("; ")}`,
      c.ungrounded && `${c.ungrounded} made-up quote${c.ungrounded === 1 ? "" : "s"} removed`,
      !c.questionOk && "no clarifying question",
    ].filter(Boolean);
    lines.push(`- **${c.id}** (${c.kind}): ${c.found.length} of ${c.expected} rules${issues.length ? ` · ${issues.join(" · ")}` : " · clean"}`);
  }
  return lines.join("\n") + "\n";
}
