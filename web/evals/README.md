# AI test sets (Tasks B1 to B3)

These check Edge's AI against cases with known answers, using the real prompts, the real provider chain (`web/lib/ai.ts`) and the real validation. They call the AI providers, so they are slow, cost a little and need the keys in `web/.env.local`. They are never part of `npm test` or CI, and they never write to the database (`evals/setup.ts` replaces it).

## Plan to checklist (B1)

```
npm run eval:plan -w @edge/web                 # all 22 cases, about 5 minutes
EVAL_CASE=07 npm run eval:plan -w @edge/web    # only cases whose id starts with 07
EVAL_GAP_MS=10000 npm run eval:plan -w @edge/web  # longer pause between AI calls
```

- Cases: `plan-to-checklist/cases.ts`. Each is a plan as a trader would type or say it, the rules a careful reader would take from it (matched by key words, so any faithful wording passes) and traps: things the trader said that are not their rules.
- Scoring: `web/lib/plan-eval.ts` (unit-tested in `npm test`). A trap counts only when it is in a rule's text, the part Edge enforces.
- Report: `results/plan-to-checklist-<date>.md`, with a summary, every case, and a run log of what Edge returned. Provider account ids in error messages are masked.

The run measures; it does not fail on a bad score. The model answers differently from run to run, so judge a prompt change (Task D7) on two or three runs, not one.

## Chart reading (B2)

```
npm run eval:charts -w @edge/web                     all 21 cases, about 6 minutes
EVAL_CASE=1 npm run eval:charts -w @edge/web         only cases whose id starts with 1
EVAL_NO_IMAGE=1 npm run eval:charts -w @edge/web     candle data only, no chart image (PRD 5.4 source B)
EVAL_SAVE_CHARTS=1 npm run eval:charts -w @edge/web  also save every chart as a PNG in results/charts/ (not committed)
GEMINI_RULE_CHECK_MODEL=gemini-3.5-flash-lite npm run eval:charts -w @edge/web   try another model for rule checks
```

- Cases: `chart-reading/cases.ts`. Each is one rule from a checklist and a chart drawn from generated candles (`chart-reading/render.ts` draws it like Edge's own chart), labelled Pass, Fail or Inconclusive. Rule types: trend filter, indicator threshold, market structure, candle pattern, pullback, trend or range, level retest, two moving averages, and rules Edge has no data for (VWAP, volume, another market).
- The answer key is checked by code: each rule type has a plain-code reading of the candles (EMA, RSI, swing points, candle bodies) that must agree with every label. `lib/chart-eval.test.ts` runs it in `npm test`, so a label can't silently go wrong.
- Each rule gets two confirmed examples (rule met, rule broken), as Edge won't check a chart rule without one (PR-CL-5).
- Scoring: `web/lib/chart-eval.ts`. The number that matters most is **false passes**: the rule is broken or can't be seen and Edge says Pass. A wrong Fail is over-strict but safe. AI failures are counted separately and left out of accuracy.
- Report: `results/chart-reading-<date>.md`, with the confusion table, every case and Edge's reasoning, and the errors of any failed AI calls.

What happens when the AI fails is tested without any AI call, in `lib/chart-check.test.ts` (part of `npm test`): a network failure, a timeout, a server error, text that isn't JSON, an answer with no result, prediction wording, prices or candles that aren't in the data, and low confidence all give Inconclusive, never Pass (REQ-LLM-2).

To add a chart case, add a generator and a `verify` for its rule type, then the case. Only label a case Inconclusive when no careful reader could call it.

## Adding a plan case

Write the plan in the trader's words. List each rule with `match` key-word groups taken from those words (`"20 ema|ema 20"` means either). Add a trap for anything that sounds like a rule but isn't one: a habit they dropped, a friend's method, a question, a story about a past trade.
