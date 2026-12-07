/**
 * A failure is never a pass (REQ-LLM-2, REQ-GT-7; Task B2).
 *
 * Runs Edge's real chart rule check (checkChartRule) and the real AI
 * provider code (lib/ai.ts) against a fake network: every way the AI can go
 * wrong (no answer, a timeout, a server error, text that isn't JSON, an
 * answer with no result, prediction wording, prices that aren't in the
 * candles, low confidence) must give Inconclusive, never Pass. No real AI
 * call is made.
 */
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Two vision providers with test keys, read by lib/ai.ts when it loads.
const savedEnv = vi.hoisted(() => {
  const saved = { ...process.env };
  process.env.GEMINI_API_KEY = "test-key";
  process.env.OPENROUTER_API_KEY = "test-key";
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_VISION_MODEL;
  return saved;
});
afterAll(() => {
  process.env = savedEnv;
});

const recorded = vi.hoisted(() => [] as Array<{ provider: string; status: string }>);
vi.mock("./db", () => ({
  db: {
    one: async () => undefined, // example image files are skipped; their descriptions still go to the model
    all: async () => [],
    run: async (text: string, ...args: unknown[]) => {
      if (text.includes("INSERT INTO llm_runs")) recorded.push({ provider: String(args[3]), status: String(args[6]) });
    },
  },
  json: (v: unknown, d: unknown) => v ?? d,
  now: () => new Date().toISOString(),
  uuid: () => crypto.randomUUID(),
}));
const examples = vi.hoisted(() => ({ confirmed: true }));
vi.mock("./evidence", () => ({
  activeImages: async () => [
    { id: "ex1", item_key: "r1", polarity: "valid", status: "confirmed", interpretation_text: "Price above the 20 EMA.", reading: null, confirmed: examples.confirmed },
  ],
  readFile: async () => Buffer.from(""),
}));

import type { Rule } from "./edge-builder";
import type { Candle } from "./market";
import { candleTable, checkChartRule, pricesInText, RULE_CHECK_TIMEOUT_MS, unseenIndicator, type Check } from "./workspace";

const rule: Rule = { item_key: "r1", category: "context", text: "Price must be above the 20 EMA", hard_gate: true, assessability: "chart", required_timeframe: null, source_span: null };
const candles: Candle[] = Array.from({ length: 40 }, (_, i) => {
  const p = 1.08 + i * 0.0005;
  return { time: 1_790_000_000 + i * 3600, open: p, high: p + 0.0004, low: p - 0.0002, close: p + 0.0003, volume: 0 };
});
const frame = { id: "f1", timeframe: "1h" as const, image: { mime: "image/png", data: Buffer.from("png") }, candles, indicators: [], decimals: 5 };
const check = (r: Rule = rule): Promise<Check> => checkChartRule({ userId: "u1", edgeId: "e1", rule: r, frame, ticket: null });

/** A provider reply carrying `content` as the model's message. */
const reply = (content: unknown, status = 200) =>
  new Response(status === 200 ? JSON.stringify({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }], usage: {} }) : String(content), { status });
const goodPass = { result: "pass", observed_facts: ["Candle 40 closes at 1.10030, above the EMA."], reasoning: "Price is above the 20 EMA.", confidence: "high", candle_range: [35, 40], cited_prices: [1.1003], reference_image_ids: ["ex1"], missing_view: null };

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  recorded.length = 0;
  examples.confirmed = true;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

function expectInconclusive(c: Check) {
  expect(c.result).toBe("inconclusive");
  expect(c.result).not.toBe("pass");
}

describe("checkChartRule: a failure is never a pass (REQ-LLM-2)", () => {
  it("passes a grounded, confident reading (control)", async () => {
    fetchMock.mockResolvedValue(reply(goodPass));
    expect((await check()).result).toBe("pass");
  });

  it("falls back to the next provider when the first one fails", async () => {
    fetchMock.mockResolvedValueOnce(reply("server error", 500)).mockResolvedValueOnce(reply(goodPass));
    expect((await check()).result).toBe("pass");
    expect(recorded.map((r) => `${r.provider} ${r.status}`)).toEqual(["google error", "openrouter ok"]);
  });

  it("a busy Gemini model (503 or 429) tries Gemini's lighter model before the next provider", async () => {
    fetchMock.mockResolvedValueOnce(reply("overloaded", 503)).mockResolvedValueOnce(reply(goodPass));
    expect((await check()).result).toBe("pass");
    expect(recorded.map((r) => `${r.provider} ${r.status}`)).toEqual(["google error", "google ok"]);
    const models = fetchMock.mock.calls.map((c) => JSON.parse(String((c[1] as RequestInit).body)).model);
    expect(models).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
  });

  it("network failure at every provider: Inconclusive", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const c = await check();
    expectInconclusive(c);
    expect(c.missing).toMatch(/didn't respond/);
  });

  it("timeout at every provider: Inconclusive, recorded as a timeout", async () => {
    fetchMock.mockRejectedValue(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
    expectInconclusive(await check());
    expect(recorded.map((r) => r.status)).toEqual(["timeout", "timeout"]);
  });

  it("each provider attempt gets the gate's time limit, not the 20 s default (REQ-GT-4)", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await check();
    expect(timeout.mock.calls.map((c) => c[0])).toEqual([RULE_CHECK_TIMEOUT_MS, RULE_CHECK_TIMEOUT_MS]);
    timeout.mockRestore();
  });

  it("server errors and rate limits: Inconclusive", async () => {
    fetchMock.mockResolvedValueOnce(reply("quota exceeded", 429)).mockResolvedValueOnce(reply("server error", 500));
    expectInconclusive(await check());
  });

  it("text that isn't JSON, even after the retry: Inconclusive", async () => {
    fetchMock.mockResolvedValue(reply("Looks good to me, the rule passes."));
    expectInconclusive(await check());
  });

  it("an answer with no valid result: Inconclusive", async () => {
    for (const result of [undefined, "yes", "PASS!", "approved"]) {
      fetchMock.mockResolvedValue(reply({ ...goodPass, result }));
      expectInconclusive(await check());
    }
  });

  it("prediction wording, even after the retry: Inconclusive (REQ-LLM-12)", async () => {
    fetchMock.mockResolvedValue(reply({ ...goodPass, reasoning: "Price is above the EMA, so this will rally to your target." }));
    expectInconclusive(await check());
  });

  it("a pass citing prices that aren't in the candles: Inconclusive (REQ-LLM-8)", async () => {
    fetchMock.mockResolvedValue(reply({ ...goodPass, cited_prices: [1.25] }));
    const c = await check();
    expectInconclusive(c);
    expect(c.reasoning).toMatch(/couldn't be verified/);
  });

  it("a pass citing candles that don't exist: Inconclusive", async () => {
    fetchMock.mockResolvedValue(reply({ ...goodPass, candle_range: [70, 95] }));
    expectInconclusive(await check());
  });

  it("a pass with low confidence: Inconclusive", async () => {
    fetchMock.mockResolvedValue(reply({ ...goodPass, confidence: "low" }));
    expectInconclusive(await check());
  });

  it("no confirmed example: Inconclusive without calling the AI (PR-CL-5)", async () => {
    examples.confirmed = false;
    expectInconclusive(await check());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("wrong timeframe: Inconclusive without calling the AI (PR-TW-4)", async () => {
    expectInconclusive(await check({ ...rule, required_timeframe: "4H" }));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("checkChartRule: fixes from the chart-reading test run (Task D7)", () => {
  /** The text Edge sent the model in its first call. */
  const sentText = () => String(fetchMock.mock.calls[0]?.[1]?.body ?? "");

  it("a rule needing an indicator Edge's chart doesn't show: Inconclusive without calling the AI (B2 case 18)", async () => {
    for (const text of ["Price must be above the VWAP", "Volume on the entry candle above the 20-candle average", "MACD line crosses above the signal line"]) {
      const c = await check({ ...rule, text });
      expectInconclusive(c);
      expect(c.reasoning).toMatch(/doesn't show/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a rule using only what Edge draws still goes to the AI", async () => {
    expect(unseenIndicator("Price above the 200 EMA and RSI under 70")).toBeNull();
    expect(unseenIndicator("Price must stay above the vwap")).toBe("VWAP");
  });

  it("tells the model which market the chart is (B2 case 09)", async () => {
    fetchMock.mockResolvedValue(reply(goodPass));
    await checkChartRule({ userId: "u1", edgeId: "e1", rule, frame: { ...frame, market: "EUR/USD" }, ticket: null });
    expect(sentText()).toContain("market EUR/USD; timeframe 1h");
  });

  it("marks the newest candle as forming, unless it has closed", () => {
    expect(candleTable(candles, [], 5, true).text.split("\n").at(-1)).toMatch(/^40 forming \|/);
    expect(candleTable(candles, [], 5, false).text.split("\n").at(-1)).toMatch(/^40 \|/);
  });

  it("a Fail citing a price the trader wrote in the rule is kept (B2 case 17)", async () => {
    const retest = { ...rule, text: "Buy only on a retest of 1.20000 after price has broken above it" };
    const fail = { ...goodPass, result: "fail", reasoning: "Price never reached 1.20000.", cited_prices: [1.2], observed_facts: ["Candles 1 to 40 stay below 1.20000."] };
    fetchMock.mockResolvedValue(reply(fail));
    expect((await check(retest)).result).toBe("fail");
    // the same price is still refused when the rule doesn't mention it
    fetchMock.mockResolvedValue(reply(fail));
    expectInconclusive(await check());
  });

  it("reads prices from the trader's words", () => {
    expect(pricesInText("Retest of 1.09000, stop 1,0850 and 2650 on gold")).toEqual([1.09, 1.085, 2650]);
  });
});
