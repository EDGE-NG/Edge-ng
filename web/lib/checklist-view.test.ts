import { describe, expect, it } from "vitest";
import { buildRuleViews, firstReading, readsLine } from "./checklist-view";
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
