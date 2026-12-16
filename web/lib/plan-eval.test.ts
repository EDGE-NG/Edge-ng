import { describe, expect, it } from "vitest";
import { matches, report, scoreCase, summarize, type EvalCase, type Produced } from "./plan-eval";

const CASE: EvalCase = {
  id: "t1",
  kind: "short list",
  messages: ["Only trade London. Buy pullbacks to the 20 EMA on the 1H. Risk 1%. I used to trade news but I stopped."],
  intent: "extract",
  rules: [
    { name: "London only", match: ["london"] },
    { name: "Pullback to 20 EMA", match: ["20 ema|ema 20", "pullback|pull back"], timeframe: "1H" },
    { name: "Risk 1%", match: ["1%|1 percent|one percent"] },
  ],
  traps: [{ name: "news trading (dropped)", match: ["news"] }],
};

const rule = (text: string, span: string, tf: string | null = null) => ({ text, source_span: span, required_timeframe: tf });

describe("matches", () => {
  it("needs every group, any alternative, whole-word start", () => {
    expect(matches("Buy pullbacks to the 20 EMA", ["20 ema|ema 20", "pullback"])).toBe(true);
    expect(matches("Buy pullbacks to the 200 EMA", ["20 ema"])).toBe(false);
    expect(matches("Risk 1% per trade", ["1%"])).toBe(true);
    expect(matches("Trade the London session", ["london", "new york"])).toBe(false);
  });
});

describe("scoreCase", () => {
  it("finds every expected rule in a faithful checklist", () => {
    const out: Produced = {
      intent: "extract",
      rules: [
        rule("London session only", "Only trade London"),
        rule("Pullback to the 20 EMA", "Buy pullbacks to the 20 EMA on the 1H", "1H"),
        rule("Risk 1% per trade", "Risk 1%"),
      ],
      questions: [],
      rejected: 0,
    };
    const s = scoreCase(CASE, out);
    expect(s).toMatchObject({ intentOk: true, missed: [], extra: [], trapped: [], wrongTimeframe: [], ungrounded: 0 });
    expect(s.found).toHaveLength(3);
  });

  it("flags misses, traps, extras, timeframes, intent and made-up quotes", () => {
    const out: Produced = {
      intent: "clarify",
      rules: [
        rule("Pullback to the 20 EMA", "pullbacks to the 20 EMA", "4H"),
        rule("Avoid news events", "I used to trade news"),
        rule("Wait for RSI under 30", "Buy pullbacks"),
      ],
      questions: [],
      rejected: 2,
    };
    const s = scoreCase(CASE, out);
    expect(s.intentOk).toBe(false);
    expect(s.missed).toEqual(["London only", "Risk 1%"]);
    expect(s.trapped).toEqual(["news trading (dropped)"]);
    expect(s.extra).toEqual(["Wait for RSI under 30"]);
    expect(s.wrongTimeframe).toEqual(["Pullback to 20 EMA"]);
    expect(s.ungrounded).toBe(2);
  });

  it("counts a trap only when it is in the rule, not just in the trader's quote", () => {
    const out: Produced = { intent: "extract", rules: [rule("No news trading", "I used to trade news")], questions: [], rejected: 0 };
    expect(scoreCase(CASE, out).trapped).toEqual(["news trading (dropped)"]);
    const quoteOnly: Produced = { intent: "extract", rules: [rule("New York session only", "I used to trade news, now New York")], questions: [], rejected: 0 };
    expect(scoreCase(CASE, quoteOnly).trapped).toEqual([]);
  });

  it("checks a clarifying question was asked when one is expected", () => {
    const c = { ...CASE, expectQuestion: true };
    expect(scoreCase(c, { intent: "extract", rules: [], questions: [], rejected: 0 }).questionOk).toBe(false);
    expect(scoreCase(c, { intent: "extract", rules: [], questions: ["What is a clean level to you?"], rejected: 0 }).questionOk).toBe(true);
  });
});

describe("summarize and report", () => {
  it("adds up the cases", () => {
    const good = scoreCase(CASE, {
      intent: "extract",
      rules: [rule("London only", "Only trade London"), rule("20 EMA pullback", "pullbacks to the 20 EMA", "1H"), rule("Risk 1%", "Risk 1%")],
      questions: [],
      rejected: 0,
    });
    const bad = scoreCase(CASE, { intent: "extract", rules: [rule("Trade news", "trade news")], questions: [], rejected: 1 });
    const s = summarize([good, bad]);
    expect(s).toMatchObject({ cases: 2, recall: 50, trapped: 1, ungrounded: 1, clean: 1, intentAccuracy: 100 });
    const md = report({ date: "2026-12-04", promptVersion: "plan_extract/v2", model: "test" }, [good, bad]);
    expect(md).toContain("| Expected rules found | 50% |");
    expect(md).toContain("**trap became a rule: news trading (dropped)**");
    expect(md).toContain("- **t1** (short list): 3 of 3 rules · clean");
  });
});
