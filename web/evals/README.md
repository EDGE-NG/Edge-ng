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

## Adding a case

Write the plan in the trader's words. List each rule with `match` key-word groups taken from those words (`"20 ema|ema 20"` means either). Add a trap for anything that sounds like a rule but isn't one: a habit they dropped, a friend's method, a question, a story about a past trade.
