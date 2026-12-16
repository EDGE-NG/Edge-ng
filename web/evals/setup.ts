/**
 * Setup for the AI test sets (vitest.evals.config.mts).
 *
 * - Loads the AI provider keys from web/.env.local into process.env (values
 *   are never printed).
 * - Replaces the database with a stub, so test runs are never written to the
 *   llm_runs table (they would count as real usage). The stub keeps each
 *   recorded run in memory instead, so the report can say which provider and
 *   model answered. A test set can answer single-row reads by setting
 *   globalThis.__evalDbOne.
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
  /** error_code of a failed call (account ids masked). */
  error: string | null;
}
export type DbOne = (text: string, ...args: unknown[]) => unknown;
const runs: RecordedRun[] = [];
(globalThis as { __evalRuns?: RecordedRun[] }).__evalRuns = runs;

vi.mock("@/lib/db", () => {
  const db = {
    // a test set can answer single-row reads (e.g. the evidence image lookup in the chart check)
    one: async (text: string, ...args: unknown[]) => (globalThis as { __evalDbOne?: DbOne }).__evalDbOne?.(text, ...args),
    all: async () => [],
    run: async (text: string, ...args: unknown[]) => {
      // recordRun: INSERT INTO llm_runs (id, user_id, job, provider, model, prompt_version, status, ...)
      if (text.includes("INSERT INTO llm_runs"))
        runs.push({ provider: String(args[3]), model: String(args[4]), status: String(args[6]), error: args[7] == null ? null : String(args[7]).replace(/\borg_[A-Za-z0-9]+/g, "org_…") });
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
