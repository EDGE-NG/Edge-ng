/**
 * Plan-to-checklist test run (Task B1; REQ-LLM-3).
 *
 * Sends every case in cases.ts through Edge's real plan builder
 * (buildFromConversation: the plan_extract prompt, the AI provider chain and
 * the quote validation), scores the checklist it returns, prints a summary
 * and saves a Markdown report to evals/results/.
 *
 *   npm run eval:plan -w @edge/web                    every case
 *   EVAL_CASE=07 npm run eval:plan -w @edge/web       cases whose id starts with 07
 *
 * The run does not fail on a bad score: it measures. Compare reports between
 * prompt versions before changing the prompt (Task D7).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { buildFromConversation, PLAN_PROMPT_VERSION, type BuildResult, type Rule } from "@/lib/edge-builder";
import { report, scoreCase, summarize, type CaseScore, type Produced } from "@/lib/plan-eval";
import { callsByProvider, maskError, modelsUsed, runs, sleep } from "../runs";
import { CASES } from "./cases";

/** Pause between AI calls, so free-tier rate limits measure the model, not the quota. */
const GAP_MS = Number(process.env.EVAL_GAP_MS ?? 6000);

/** Run one case; an AI failure is retried once after a longer pause. */
async function runCase(messages: string[]): Promise<{ out: Produced; error: string | null }> {
  let error: string | null = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    let current: Rule[] = [];
    let out: Produced = { intent: "error", rules: [], questions: [], rejected: 0 };
    error = null;
    // One message at a time, as in the chat: later messages revise the checklist so far.
    for (let i = 0; i < messages.length; i++) {
      try {
        const r: BuildResult = await buildFromConversation({ userId: "", traderMessages: messages.slice(0, i + 1), current });
        out = r;
        if (r.rules.length) current = r.rules;
      } catch (err) {
        error = maskError(err);
        out = { intent: "error", rules: [], questions: [], rejected: 0 };
        break;
      }
      await sleep(GAP_MS);
    }
    if (!error) return { out, error: null };
    await sleep(GAP_MS * 5);
  }
  return { out: { intent: "error", rules: [], questions: [], rejected: 0 }, error };
}

it("plan-to-checklist test set", async () => {
  const only = process.env.EVAL_CASE;
  const cases = CASES.filter((c) => !only || c.id.startsWith(only));
  const scores: CaseScore[] = [];

  const log: string[] = [];
  for (const c of cases) {
    const { out, error } = await runCase(c.messages);
    const sc = scoreCase(c, out);
    scores.push(sc);
    log.push(
      `- ${c.id}: intent ${out.intent}, ${sc.found.length}/${sc.expected} rules` +
        (out.rules.length ? ` · Edge's rules: ${out.rules.map((r) => `"${r.text}"`).join(", ")}` : "") +
        (out.questions.length ? ` · questions: ${out.questions.map((q) => `"${q}"`).join(" ")}` : "") +
        (error ? ` · **AI call failed twice: ${error}**` : "")
    );
  }

  const used = modelsUsed();
  const date = new Date().toISOString().slice(0, 10);
  const failed = log.filter((l) => l.includes("AI call failed")).length;
  const notOk = runs().filter((r) => r.status !== "ok").length;
  const md = [
    report({ date, promptVersion: PLAN_PROMPT_VERSION, model: used, calls: callsByProvider() }, scores),
    failed ? `**${failed} case${failed === 1 ? "" : "s"} could not be scored: the AI call failed twice (see the run log). Rerun before drawing conclusions.**\n` : "",
    `## Run log\n`,
    `AI calls: ${runs().length}, not ok: ${notOk}. Each line: what Edge returned.\n`,
    log.join("\n"),
    "",
  ].join("\n");
  mkdirSync(new URL("../results/", import.meta.url), { recursive: true });
  const file = new URL(`../results/plan-to-checklist-${date}${only ? `-${only}` : ""}.md`, import.meta.url);
  writeFileSync(file, md);

  console.log("\n" + JSON.stringify(summarize(scores), null, 1));
  console.log(`\nAI runs: ${runs().length} (${runs().filter((r) => r.status !== "ok").length} not ok) · models: ${used}`);
  console.log(`Report: ${file.pathname}`);
});
