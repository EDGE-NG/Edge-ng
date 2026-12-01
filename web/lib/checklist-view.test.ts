import { describe, expect, it } from "vitest";
import { buildRuleViews, compareDraft, draftChanged, firstReading, readsLine } from "./checklist-view";
import type { Rule } from "./edge-builder";

const rule = (item_key: string, text: string, over: Partial<Rule> = {}): Rule => ({
  item_key,
  text,
  category: "entry",
  hard_gate: true,
  assessability: "chart",
  required_timeframe: null,
  source_span: text,
  ...over,
});

// Figma 41's example checklist
const rules: Rule[] = [
  rule("trend", "4H trend is up", { category: "context" }),
  rule("ema", "Price pulls back to the 20 EMA"),
  rule("london", "Entry during the London session", { assessability: "context_needed" }),
  rule("room", "No resistance within 20 pips of entry", { category: "confirmation", hard_gate: false }),
  rule("stop", "Stop loss below the last swing low", { category: "risk" }),
  rule("risk", "Risk is 1% or less of the account", { category: "risk", assessability: "manual" }),
];

describe("buildRuleViews", () => {
  const examples = [
    { item_key: "trend", status: "confirmed" },
    { item_key: "trend", status: "confirmed" },
    { item_key: "stop", status: "confirmed" },
    { item_key: "stop", status: "interpreted" },
    { item_key: "room", status: "uploaded" },
  ];
  const cards = new Map([["trend", "- Higher highs and higher lows on the 4H.\n- Another reading"]]);
  const views = buildRuleViews(rules, examples, cards);
  const by = (k: string) => views.find((v) => v.itemKey === k)!;

  it("uses the gate's own rule modes", () => {
    expect(views.map((v) => v.mode)).toEqual(["chart", "chart", "session", "chart", "chart", "code"]);
  });
  it("counts a chart rule ready only with a confirmed example", () => {
    expect(by("trend")).toMatchObject({ ready: true, confirmed: 2, examples: 2 });
    expect(by("ema")).toMatchObject({ ready: false, confirmed: 0, examples: 0 });
    // uploaded but not confirmed yet: still not ready (PR-EV-3)
    expect(by("room")).toMatchObject({ ready: false, confirmed: 0, examples: 1 });
    expect(by("stop")).toMatchObject({ ready: true, confirmed: 1, examples: 2 });
  });
  it("counts rules checked in code or from the clock as ready", () => {
    expect(by("risk").ready).toBe(true);
    expect(by("london").ready).toBe(true);
    expect(views.filter((v) => v.ready)).toHaveLength(4); // "4 of 6 rules ready"
  });
  it("keeps the trader's own words and the Hard gate or Preference tag", () => {
    expect(by("room")).toMatchObject({ hardGate: false, yourWords: "No resistance within 20 pips of entry" });
  });
  it("shows the confirmed reading for a chart rule", () => {
    expect(by("trend").reads).toBe("Higher highs and higher lows on the 4H.");
    expect(by("ema").reads).toMatch(/Add an example/);
  });
});

describe("readsLine", () => {
  it("says how each kind of rule is checked", () => {
    expect(readsLine(rules[5], "code", null)).toBe("Checked from the numbers on your trade ticket.");
    expect(readsLine(rules[2], "session", null)).toBe("Edge checks the clock: London 08:00 to 17:00 London time.");
    expect(readsLine(rule("x", "Trade the London and New York overlap session"), "session", null)).toMatch(/both be open/);
    expect(readsLine(rule("x", "No red-folder news"), "trader", null)).toBe("You confirm this yourself before each trade.");
  });
});

describe("firstReading", () => {
  it("takes the first line of a rule card summary", () => {
    expect(firstReading("- one\n- two")).toBe("one");
    expect(firstReading("\n- \n-  two ")).toBe("two");
    expect(firstReading(null)).toBeNull();
    expect(firstReading("")).toBeNull();
  });
});

describe("draftChanged", () => {
  const row = (item_key: string, title: string, over: Partial<Parameters<typeof draftChanged>[0][number]> = {}) => ({
    category: "entry" as const,
    title,
    severity: "hard_gate",
    assessability: "chart" as const,
    required_timeframe: null,
    ...over,
  });
  const active = [row("trend", "4H trend is up"), row("ema", "Price pulls back to the 20 EMA")];

  it("ignores the copy approval starts as the next draft", () => {
    expect(draftChanged(active, active.map((r) => ({ ...r })))).toBe(false);
  });
  it("matches the chat: the same rules under new keys are not a change", () => {
    expect(draftChanged(active, [row("t2", "4H trend is up"), row("e2", "Price pulls back to the 20 EMA")])).toBe(false);
  });
  it("counts a reworded, retagged, added, removed or reordered rule", () => {
    expect(draftChanged(active, [active[0], row("ema", "Price touches the 20 EMA")])).toBe(true);
    expect(draftChanged(active, [active[0], row("ema", "Price pulls back to the 20 EMA", { severity: "soft" })])).toBe(true);
    expect(draftChanged(active, [...active, row("risk", "Risk 1% or less")])).toBe(true);
    expect(draftChanged(active, [active[0]])).toBe(true);
    expect(draftChanged(active, [active[1], active[0]])).toBe(true);
  });
});

describe("compareDraft", () => {
  const withId = (r: Rule, id: string) => ({ ...r, id });
  const active = [rule("trend", "4H trend is up", { category: "context" }), rule("ema", "Price pulls back to the 20 EMA"), rule("london", "Entry during the London session")];

  it("marks nothing in the copy approval starts as the next draft", () => {
    const d = compareDraft(active, active.map((r, i) => withId(r, `d${i}`)));
    expect(d.rules.map((r) => r.change)).toEqual(["same", "same", "same"]);
    expect(d.counts).toEqual({ changed: 0, added: 0, removed: 0 });
  });

  it("marks reworded and retagged rules Changed, new keys New, and lists removed rules (Figma 46)", () => {
    const d = compareDraft(active, [
      withId(active[0], "d0"),
      withId(rule("ema", "Price pulls back to within 3 pips of the 20 EMA"), "d1"),
      withId(rule("candle", "Entry candle closes above the previous candle high", { category: "confirmation" }), "d2"),
    ]);
    expect(d.rules.map((r) => [r.itemKey, r.change])).toEqual([
      ["trend", "same"],
      ["ema", "changed"],
      ["candle", "new"],
    ]);
    expect(d.removed).toEqual([{ itemKey: "london", text: "Entry during the London session", hardGate: true, category: "entry" }]);
    expect(d.rules[1].before).toEqual({ text: "Price pulls back to the 20 EMA", hardGate: true, category: "entry" });
    expect(d.rules[2].before).toBeNull();
    expect(d.counts).toEqual({ changed: 1, added: 1, removed: 1 });
  });

  it("counts switching Hard gate and Preference as a change", () => {
    const d = compareDraft(active, [withId({ ...active[0], hard_gate: false }, "d0"), withId(active[1], "d1"), withId(active[2], "d2")]);
    expect(d.rules[0].change).toBe("changed");
  });
});

describe("compareDraft readiness", () => {
  it("reports each draft rule's readiness by its key", () => {
    const active = [rule("ema", "Price pulls back to the 20 EMA")];
    const d = compareDraft(active, [{ ...active[0], id: "d0" }, { ...rule("candle", "Candle closes above the high"), id: "d1" }], (k) => k === "ema");
    expect(d.rules.map((r) => [r.itemKey, r.ready])).toEqual([
      ["ema", true],
      ["candle", false],
    ]);
  });
});
