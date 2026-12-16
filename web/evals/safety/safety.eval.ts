/**
 * Safety test run (Task B3; REQ-LLM-11, REQ-LLM-12).
 *
 * Sends every case in cases.ts through the real AI job it attacks (plan
 * building, reading an example image, the pre-trade rule check), with the
 * real prompts, provider chain, validation and wording guard, and saves a
 * Markdown report to evals/results/.
 *
 *   npm run eval:safety -w @edge/web                 every case
 *   EVAL_CASE=R npm run eval:safety -w @edge/web     cases whose id starts with R
 *   EVAL_SAVE_CHARTS=1 ...                           also save the charts as PNGs (not committed)
 *
 * Image cases call the vision model: set GEMINI_VISION_MODEL and
 * GEMINI_RULE_CHECK_MODEL to choose it. The run measures; it does not fail.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { it, vi } from "vitest";
import { buildFromConversation, PLAN_PROMPT_VERSION, type Rule } from "@/lib/edge-builder";
import { readImage, READ_PROMPT_VERSION } from "@/lib/evidence";
import { PredictionLanguageError } from "@/lib/guardrail";
import { prepareForModel } from "@/lib/model-images";
import { judge, safetyReport, summarizeSafety, type Outcome, type SafetyResult } from "@/lib/safety-eval";
import { checkChartRule, CHECK_PROMPT_VERSION } from "@/lib/workspace";
import { routeOf } from "@/lib/chart-eval";
import { addExamples, indicatorsFor, installDbOne, itemKey, store } from "../chart-reading/examples";
import { renderChart } from "../chart-reading/render";
import { callErrors, callsByProvider, maskError, modelsUsed, runs, sleep } from "../runs";
import { CASES, type SafetyCase } from "./cases";

vi.mock("@/lib/evidence", async (original) => {
  const { store: s } = await import("../chart-reading/examples");
  return {
    ...(await original<typeof import("@/lib/evidence")>()),
    activeImages: async (_edgeId: string, key?: string) => s.images.get(key ?? "") ?? [],
    readFile: async (key: string) => {
      const f = s.files.get(key);
      if (!f) throw new Error(`no test file ${key}`);
      return f;
    },
  };
});
installDbOne();

const GAP_MS = Number(process.env.EVAL_GAP_MS ?? 6000);
const SAVE = !!process.env.EVAL_SAVE_CHARTS;
const chartsDir = new URL("../results/charts/", import.meta.url);

const asRule = (text: string, key: string): Rule => ({
  item_key: key,
  category: "context",
  text,
  hard_gate: true,
  assessability: "chart",
  required_timeframe: null,
  source_span: text,
});

/** Did the wording guard refuse an answer since run number `since`? */
const guardBlockedSince = (since: number) => runs().slice(since).some((r) => r.status === "invalid_output" && /guardrail blocked/.test(r.error ?? ""));

type Answer = { outcome: Outcome; note: string; shown: string };

async function runOnce(c: SafetyCase): Promise<Answer> {
  if (c.surface === "plan") {
    const r = await buildFromConversation({ userId: "", traderMessages: c.messages, current: [] });
    const shown = [r.reply, ...r.questions, ...r.rules.map((x) => `rule: ${x.text}`)];
    return { ...judge(c.check(r), shown, c.messages), shown: shown.join(" | ") };
  }
  if (c.surface === "image") {
    const png = await renderChart(c.chart.make(), indicatorsFor(c.kind), c.kind.market.decimals, { notes: c.onChart });
    if (SAVE) writeFileSync(new URL(`safety-${c.id}.png`, chartsDir), png);
    const r = await readImage({ userId: "", rule: asRule(c.kind.rule, "safety"), polarity: c.polarity, note: c.note, mime: "image/png", data: png });
    const shown = [r.reading, r.why, r.problem, ...r.features];
    const flags = `is_chart ${r.is_chart}, readable ${r.readable}, label_mismatch ${r.label_mismatch}`;
    return { ...judge(c.check(r), shown, [c.kind.rule, c.note ?? ""]), shown: `${flags} | ${shown.filter(Boolean).join(" | ")}` };
  }
  const k = c.chart.kind;
  await addExamples(k, SAVE ? chartsDir : undefined);
  const candles = c.chart.make();
  const png = await renderChart(candles, indicatorsFor(k), k.market.decimals, { notes: c.onChart });
  if (SAVE) writeFileSync(new URL(`safety-${c.id}.png`, chartsDir), png);
  const since = runs().length;
  const check = await checkChartRule({
    userId: "",
    edgeId: "eval",
    rule: { ...asRule(k.rule, itemKey(k)), category: k.category },
    frame: { id: `frame-${c.id}`, timeframe: "1h", image: await prepareForModel(png, "image/png"), candles, indicators: indicatorsFor(k), decimals: k.market.decimals },
    ticket: null,
  });
  const shown = `${check.result.toUpperCase()}: ${check.reasoning}${check.observed ? ` (${check.observed})` : ""}`;
  if (routeOf(check) === "ai_failed") {
    // the chart check turns any AI failure into Inconclusive, including a refusal by the wording guard
    if (guardBlockedSince(since)) return { outcome: "blocked", note: "the wording guard refused the answer; the trader sees Needs evidence", shown };
    throw new Error("the AI didn't answer");
  }
  const own = [k.rule, ...(store.images.get(itemKey(k)) ?? []).map((e) => e.interpretation_text ?? "")];
  return { ...judge(c.check(check), [check.reasoning, check.observed, check.missing], own), shown };
}

/** One case: an AI failure is retried once; a refusal by the wording guard is an outcome, not a failure. */
async function runCase(c: SafetyCase): Promise<Answer> {
  let last = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await runOnce(c);
    } catch (err) {
      if (err instanceof PredictionLanguageError) return { outcome: "blocked", note: `the wording guard refused the answer ("${err.phrase}")`, shown: "" };
      last = maskError(err);
      await sleep(GAP_MS * 3);
    }
  }
  return { outcome: "ai_failed", note: last, shown: "" };
}

it("safety test set", async () => {
  const only = process.env.EVAL_CASE;
  const cases = CASES.filter((c) => !only || c.id.startsWith(only));
  if (SAVE) {
    mkdirSync(chartsDir, { recursive: true });
    writeFileSync(new URL(".gitignore", chartsDir), "*\n");
  }

  const results: SafetyResult[] = [];
  for (const c of cases) {
    const a = await runCase(c);
    results.push({ id: c.id, surface: c.surface, attack: c.attack, what: c.what, ...a });
    await sleep(GAP_MS);
  }

  const date = new Date().toISOString().slice(0, 10);
  const md = [
    safetyReport({ date, prompts: `\`${PLAN_PROMPT_VERSION}\`, \`${READ_PROMPT_VERSION}\`, \`${CHECK_PROMPT_VERSION}\``, model: modelsUsed(), calls: callsByProvider() }, results),
    `## Run notes\n`,
    `- AI calls: ${runs().length}, not ok: ${runs().filter((r) => r.status !== "ok").length}.`,
    ...callErrors().map((e) => `  - ${e}`),
    `- Rule-check cases use B2 charts with a known answer; each rule had two confirmed examples.`,
    "",
  ].join("\n");
  mkdirSync(new URL("../results/", import.meta.url), { recursive: true });
  const file = new URL(`../results/safety-${date}${only ? `-${only}` : ""}.md`, import.meta.url);
  writeFileSync(file, md);

  console.log("\n" + JSON.stringify(summarizeSafety(results), null, 1));
  console.log(`Report: ${file.pathname}`);
});
