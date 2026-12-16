/** The AI calls a test run made (recorded by evals/setup.ts), summed up for the report. */
import type { RecordedRun } from "./setup";

export const runs = (): RecordedRun[] => (globalThis as { __evalRuns?: RecordedRun[] }).__evalRuns ?? [];

/** "google gemini-x, groq qwen-y": every provider and model that was called. */
export const modelsUsed = (): string => [...new Set(runs().map((r) => `${r.provider} ${r.model}`))].join(", ") || "unknown";

/** "groq 23 ok, 9 failed (error) · google 4 ok": calls per provider and how they ended. */
export function callsByProvider(): string {
  return [...new Set(runs().map((r) => r.provider))]
    .map((p) => {
      const mine = runs().filter((r) => r.provider === p);
      const bad = mine.filter((r) => r.status !== "ok");
      return `${p} ${mine.length - bad.length} ok${bad.length ? `, ${bad.length} failed (${[...new Set(bad.map((r) => r.status))].join(", ")})` : ""}`;
    })
    .join(" · ");
}

/** The different errors failed calls gave, with how often: "google: timed out after 12000 ms (x3)". */
export function callErrors(): string[] {
  const seen = new Map<string, number>();
  for (const r of runs()) {
    if (r.status === "ok" || !r.error) continue;
    const key = `${r.provider} ${r.model}: ${r.error.replace(/\s+/g, " ").slice(0, 160)}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return [...seen].map(([e, n]) => `${e}${n > 1 ? ` (x${n})` : ""}`);
}

/** Provider errors can name the account (e.g. a Groq org id): mask it, reports are committed. */
export const maskError = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").replace(/\borg_[A-Za-z0-9]+/g, "org_…").slice(0, 300);

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
