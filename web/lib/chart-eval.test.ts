import { describe, expect, it, vi } from "vitest";

// the indicator maths lives in market.ts, which also loads the database module
vi.mock("./db", () => ({ db: {}, json: (v: unknown, d: unknown) => v ?? d }));

import { CASES, EXAMPLE_SEEDS, KINDS } from "../evals/chart-reading/cases";
import { chartReport, makeCandles, routeOf, summarizeCharts, swings, type ChartCaseScore } from "./chart-eval";

describe("the answer key (Task B2)", () => {
  it.each(CASES.map((c) => [c.id, c] as const))("%s: plain code reads the chart the same way as the label", (_, c) => {
    expect(c.kind.verify(c.make())).toBe(c.expected);
  });

  it.each(KINDS.map((k) => [k.rule, k] as const))("examples for %s show the rule met and broken", (_, k) => {
    if (k.kind === "data Edge doesn't have") return; // their examples are described, not drawn
    expect(k.verify(k.examples.valid.make(EXAMPLE_SEEDS.valid))).toBe("pass");
    expect(k.verify(k.examples.invalid.make(EXAMPLE_SEEDS.invalid))).toBe("fail");
  });

  it("has Pass, Fail and Inconclusive cases", () => {
    const n = (l: string) => CASES.filter((c) => c.expected === l).length;
    expect(n("pass")).toBeGreaterThanOrEqual(5);
    expect(n("fail")).toBeGreaterThanOrEqual(5);
    expect(n("inconclusive")).toBeGreaterThanOrEqual(3);
  });
});

describe("makeCandles", () => {
  it("is the same on every run and keeps every candle well formed", () => {
    const s = { start: 1.085, legs: [{ bars: 50, drift: 0.0002, vol: 0.0005 }], decimals: 5, step: 3600, seed: 7, wick: 0.0003 };
    const a = makeCandles(s);
    expect(makeCandles(s)).toEqual(a);
    for (const k of a) {
      expect(k.high).toBeGreaterThanOrEqual(Math.max(k.open, k.close));
      expect(k.low).toBeLessThanOrEqual(Math.min(k.open, k.close));
    }
    expect(a[1].time - a[0].time).toBe(3600);
  });

  it("finds swing points", () => {
    const c = makeCandles({ start: 1, legs: [1.1, 1, 1.1, 1].map((to) => ({ bars: 8, to, noise: 0 })), decimals: 5, step: 60, seed: 1, wick: 0 });
    expect(swings(c)).toEqual({ highs: [1.1, 1.1], lows: [1] });
  });
});

describe("scoring", () => {
  const score = (id: string, expected: ChartCaseScore["expected"], got: ChartCaseScore["got"], route: ChartCaseScore["route"] = "judged"): ChartCaseScore => ({
    id,
    kind: "test",
    expected,
    got,
    route,
    confidence: "high",
    reasoning: "",
  });

  it("tells an AI failure and an unverified reading from the model's own Inconclusive", () => {
    expect(routeOf({ result: "inconclusive", reasoning: "Edge couldn't check this rule just now.", missing: "a re-check (the AI service didn't respond)", confidence: null })).toBe("ai_failed");
    expect(routeOf({ result: "inconclusive", reasoning: "Edge's reading couldn't be verified against the price data (x), so it isn't used.", missing: "", confidence: "low" })).toBe("unverified");
    expect(routeOf({ result: "inconclusive", reasoning: "Too few candles.", missing: "more history", confidence: "medium" })).toBe("judged");
  });

  it("counts false passes and leaves AI failures out of accuracy", () => {
    const s = summarizeCharts([
      score("a", "pass", "pass"),
      score("b", "fail", "pass"),
      score("c", "inconclusive", "pass"),
      score("d", "pass", "fail"),
      score("e", "fail", "inconclusive", "ai_failed"),
    ]);
    expect(s).toMatchObject({ cases: 5, answered: 4, accuracy: 25, falsePass: 2, wrongFail: 1, aiFailed: 1 });
    expect(s.confusion.fail.pass).toBe(1);
    expect(s.byExpected.pass).toEqual({ n: 2, right: 1 });
  });

  it("writes a report that flags false passes", () => {
    const md = chartReport({ date: "2026-12-04", promptVersion: "rule_check/v2", model: "test", images: true }, [score("b", "fail", "pass")]);
    expect(md).toContain("| **False passes** (rule broken or not visible, Edge said Pass) | **1** |");
    expect(md).toContain("**FALSE PASS**");
  });
});
