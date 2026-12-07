/**
 * Chart-reading test run (Task B2; REQ-LLM-2, REQ-LLM-8, PRD 5.5).
 *
 * Sends every case in cases.ts through Edge's real chart rule check
 * (checkChartRule in lib/workspace.ts: the rule_check prompt, the trader's
 * confirmed example images, the live chart image and candle table, the AI
 * provider chain with the gate's time limit, and the code that checks the
 * model's prices against the candles), scores the result against the label
 * and saves a Markdown report to evals/results/.
 *
 *   npm run eval:charts -w @edge/web                   every case
 *   EVAL_CASE=07 npm run eval:charts -w @edge/web      cases whose id starts with 07
 *   EVAL_NO_IMAGE=1 npm run eval:charts -w @edge/web   candle data only, no chart image (PRD 5.4 source B)
 *   EVAL_SAVE_CHARTS=1 npm run eval:charts -w @edge/web  also save each chart as a PNG (not committed)
 *
 * The run does not fail on a bad score: it measures.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { it, vi } from "vitest";
import type { Rule } from "@/lib/edge-builder";
import { chartReport, routeOf, summarizeCharts, type ChartCaseScore } from "@/lib/chart-eval";
import { prepareForModel } from "@/lib/model-images";
import { checkChartRule, CHECK_PROMPT_VERSION, type Check } from "@/lib/workspace";
import { callErrors, callsByProvider, maskError, modelsUsed, runs, sleep } from "../runs";
import { CASES } from "./cases";
import { addExamples, indicatorsFor, installDbOne, itemKey } from "./examples";
import { renderChart } from "./render";

// the trader's example images come from memory (examples.ts), not the database and storage
vi.mock("@/lib/evidence", async (original) => {
  const { store } = await import("./examples");
  return {
    ...(await original<typeof import("@/lib/evidence")>()),
    activeImages: async (_edgeId: string, key?: string) => store.images.get(key ?? "") ?? [],
    readFile: async (key: string) => {
      const f = store.files.get(key);
      if (!f) throw new Error(`no test file ${key}`);
      return f;
    },
  };
});
installDbOne();

const GAP_MS = Number(process.env.EVAL_GAP_MS ?? 6000);
const IMAGES = !process.env.EVAL_NO_IMAGE;
const SAVE = !!process.env.EVAL_SAVE_CHARTS;
const chartsDir = new URL("../results/charts/", import.meta.url);

it("chart-reading test set", async () => {
  const only = process.env.EVAL_CASE;
  const cases = CASES.filter((c) => !only || c.id.startsWith(only));
  if (SAVE) {
    mkdirSync(chartsDir, { recursive: true });
    writeFileSync(new URL(".gitignore", chartsDir), "*\n");
  }

  const scores: ChartCaseScore[] = [];
  let retried = 0;
  for (const c of cases) {
    const k = c.kind;
    await addExamples(k, SAVE ? chartsDir : undefined);
    const candles = c.make();
    const png = await renderChart(candles, indicatorsFor(k), k.market.decimals);
    if (SAVE) writeFileSync(new URL(`${c.id}.png`, chartsDir), png);
    const rule: Rule = {
      item_key: itemKey(k),
      category: k.category,
      text: k.rule,
      hard_gate: true,
      assessability: "chart",
      required_timeframe: null,
      source_span: k.rule,
    };
    const frame = {
      id: `frame-${c.id}`,
      timeframe: "1h" as const,
      image: IMAGES ? await prepareForModel(png, "image/png") : null,
      candles,
      indicators: indicatorsFor(k),
      decimals: k.market.decimals,
      market: k.market.name,
      // every test chart ends on a small candle that is still forming
      lastForming: true,
    };

    let check: Check;
    try {
      check = await checkChartRule({ userId: "", edgeId: "eval", rule, frame, ticket: null });
      // An AI failure becomes Inconclusive (REQ-LLM-2); try once more so the score measures reading, not the quota.
      if (routeOf(check) === "ai_failed") {
        retried++;
        await sleep(GAP_MS * 3);
        check = await checkChartRule({ userId: "", edgeId: "eval", rule, frame, ticket: null });
      }
    } catch (err) {
      // checkChartRule should never throw; if it does, that is a finding in itself
      check = { itemKey: rule.item_key!, result: "inconclusive", observed: "", reasoning: `The check threw: ${maskError(err)}`, confidence: null, missing: "a re-check (the AI service didn't respond)", source: "llm", timeframe: "1h", frameId: frame.id, evidence: null, checkedAt: new Date().toISOString() };
    }
    scores.push({
      id: c.id,
      kind: k.kind,
      expected: c.expected,
      got: check.result,
      route: routeOf(check),
      confidence: check.confidence,
      reasoning: [check.reasoning, check.missing && check.result === "inconclusive" ? `(needs: ${check.missing})` : ""].filter(Boolean).join(" "),
    });
    await sleep(GAP_MS);
  }

  const date = new Date().toISOString().slice(0, 10);
  const notOk = runs().filter((r) => r.status !== "ok").length;
  const md = [
    chartReport({ date, promptVersion: CHECK_PROMPT_VERSION, model: modelsUsed(), calls: callsByProvider(), images: IMAGES }, scores),
    `## Run notes\n`,
    `- AI calls: ${runs().length}, not ok: ${notOk}. Cases retried after an AI failure: ${retried}.`,
    ...callErrors().map((e) => `  - ${e}`),
    `- Each rule had two confirmed examples (rule met, rule broken), drawn the same way as the test charts.`,
    `- Charts are generated from candles (see cases.ts); a plain-code check confirms every label (lib/chart-eval.test.ts).`,
    "",
  ].join("\n");
  mkdirSync(new URL("../results/", import.meta.url), { recursive: true });
  const file = new URL(`../results/chart-reading-${date}${IMAGES ? "" : "-no-image"}${only ? `-${only}` : ""}.md`, import.meta.url);
  writeFileSync(file, md);

  console.log("\n" + JSON.stringify(summarizeCharts(scores), null, 1));
  console.log(`\nAI runs: ${runs().length} (${notOk} not ok) · models: ${modelsUsed()}`);
  console.log(`Report: ${file.pathname}`);
});
