import { defineConfig } from "vitest/config";

/**
 * AI test sets (Tasks B1 to B3): they call the real AI providers, so they are
 * slow, cost a little and need the keys in web/.env.local. Never part of
 * `npm test` or CI. Run with `npm run eval:plan`, `eval:charts` or `eval:safety` (-w @edge/web).
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["evals/**/*.eval.ts"],
    setupFiles: ["evals/setup.ts"],
    testTimeout: 30 * 60_000,
  },
});
