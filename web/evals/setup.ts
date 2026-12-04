/**
 * Setup for the AI test sets (vitest.evals.config.mts).
 *
 * - Loads the AI provider keys from web/.env.local into process.env (values
 *   are never printed).
 * - Replaces the database with a stub, so test runs are never written to the
 *   llm_runs table (they would count as real usage). The stub keeps each
 *   recorded run in memory instead, so the report can say which provider and
 *   model answered.
 */
import { existsSync, readFileSync } from "node:fs";
import { vi } from "vitest";

const envFile = new URL("../.env.local", import.meta.url);
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

export interface RecordedRun {
  provider: string;
  model: string;
  status: string;
}
const runs: RecordedRun[] = [];
(globalThis as { __evalRuns?: RecordedRun[] }).__evalRuns = runs;

vi.mock("@/lib/db", () => {
  const db = {
    one: async () => undefined,
    all: async () => [],
    run: async (text: string, ...args: unknown[]) => {
      // recordRun: INSERT INTO llm_runs (id, user_id, job, provider, model, prompt_version, status, ...)
      if (text.includes("INSERT INTO llm_runs")) runs.push({ provider: String(args[3]), model: String(args[4]), status: String(args[6]) });
    },
    tx: async <T>(fn: (t: unknown) => Promise<T>) => fn(db),
  };
  return {
    db,
    sql: {},
    uuid: () => crypto.randomUUID(),
    now: () => new Date().toISOString(),
    json: <T>(v: unknown, fallback: T) => (v == null ? fallback : (v as T)),
    toPg: (t: string) => t,
  };
});
