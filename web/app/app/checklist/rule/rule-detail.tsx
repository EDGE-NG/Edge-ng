"use client";

/**
 * Rule detail (Task D4, Figma 43 and 44; PRD 4.2, 4.3, PR-EV-1, PR-EV-3, REQ-LLM-3).
 *
 * One rule of the active version: the trader's own words it came from, whether
 * it is a Hard gate or a Preference (locked in this version; changing it is an
 * edit as a new version), and, for rules Edge reads on the chart, its 1 to 6
 * examples with how Edge reads each one, Confirm reading and Edit, a Coverage
 * checklist, and Add example.
 *
 * Uses the existing APIs only: /api/checklists (the rule, its mode and the
 * trader's words) and /api/evidence (examples: upload, Edge's reading,
 * confirm or correct). Nothing is used at the gate until the trader confirms
 * the reading (PR-EV-3).
 */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AppFrame from "../../../_components/app-frame";
import { IconCheck, IconCheckCircle, IconPencil, IconPlus, IconXCircle } from "../../../_components/icons";
import { toast } from "../../../_components/toaster";
import { handleSessionExpired } from "@/lib/client-auth";
import type { ChecklistView, RuleView } from "@/lib/checklist-view";
import { GROUP_LABEL } from "../shared";
import AddExample, { type Example } from "./add-example";

const MAX = 6;

interface EvidenceRule {
  item_key: string;
  images: Example[];
}
interface EvidenceList {
  edgeId: string;
  rules: EvidenceRule[];
}

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (res.status === 401) {
    handleSessionExpired();
    return null;
  }
  if (!res.ok) throw new Error("load");
  return (await res.json()) as T;
}

function Check({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {done ? <IconCheckCircle className="h-4 w-4 shrink-0 text-accent" /> : <span className="h-4 w-4 shrink-0 rounded-full border border-line" aria-hidden />}
      <span className={done ? "" : "text-ink/70"}>{children}</span>
      <span className="sr-only">{done ? "(done)" : "(not yet)"}</span>
    </li>
  );
}

export default function RuleDetail() {
  const [list, setList] = useState<ChecklistView | null>(null);
  const [rule, setRule] = useState<RuleView | null>(null);
  const [examples, setExamples] = useState<Example[]>([]);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("id");
    const key = q.get("key");
    try {
      const [lists, evidence] = await Promise.all([
        getJson<{ checklists: ChecklistView[] }>("/api/checklists"),
        getJson<{ checklists: EvidenceList[] }>("/api/evidence"),
      ]);
      if (!lists || !evidence) return;
      const l = lists.checklists.find((c) => c.id === id) ?? null;
      const r = l?.rules.find((x) => x.itemKey === key) ?? null;
      if (!l || !r) return setError("This rule isn't in your active checklist.");
      setList(l);
      setRule(r);
      setExamples(evidence.checklists.find((c) => c.edgeId === id)?.rules.find((x) => x.item_key === key)?.images ?? []);
    } catch {
      setError("Couldn't load this rule. Check your connection and try again.");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void load();
    });
    return () => {
      alive = false;
    };
  }, [load]);

  const back = list ? `/app/checklist?id=${list.id}` : "/app/checklist";
  const version = list?.active?.versionNumber;
  const chart = rule?.mode === "chart";
  const good = examples.filter((e) => e.polarity === "valid").length;
  const bad = examples.length - good;
  const timeframes = new Set(examples.map((e) => e.reading?.timeframe).filter(Boolean)).size;
  const allConfirmed = examples.length > 0 && examples.every((e) => e.confirmed);

  return (
    <AppFrame active="checklist" title="Checklist">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-8 sm:px-6">
        <Link href={back} className="text-sm text-muted hover:text-ink">
          ← Back to the checklist
        </Link>
        {error && (
          <p role="alert" className="mt-4 text-sm text-fail">
            {error}
          </p>
        )}
        {!rule || !list ? (
          !error && <p className="mt-6 text-sm text-muted">Loading the rule…</p>
        ) : (
          <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="grid min-w-0 gap-5">
              <section className="card" aria-labelledby="rule-title">
                <h2 id="rule-title" className="text-2xl font-medium leading-tight tracking-[-0.03em]">
                  {rule.text}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {GROUP_LABEL[rule.category]} rule · Version {version}
                </p>

                {rule.yourWords && (
                  <figure className="mt-5">
                    <figcaption className="text-xs text-muted">Your words</figcaption>
                    <blockquote className="mt-1 border-l-2 border-accent/60 pl-3 text-[0.97rem] text-ink/90">
                      “{rule.yourWords}”
                    </blockquote>
                  </figure>
                )}

                <div className="mt-5">
                  <p id="rule-kind" className="text-xs text-muted">
                    This rule is a
                  </p>
                  <div role="group" aria-labelledby="rule-kind" className="mt-1.5 inline-grid grid-cols-2 rounded-full border border-line bg-panel p-1">
                    {([true, false] as const).map((hard) => (
                      <span
                        key={String(hard)}
                        aria-current={rule.hardGate === hard ? "true" : undefined}
                        className={`rounded-full px-3.5 py-1.5 text-center text-xs font-medium ${rule.hardGate === hard ? "bg-surface text-ink shadow-[0_1px_0_var(--color-line)]" : "text-muted"}`}
                      >
                        {rule.hardGate === hard && <IconCheck className="mr-1 inline h-3 w-3" />}
                        {hard ? "Hard gate" : "Preference"}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-ink/70">
                    Rule text is locked in version {version}.{" "}
                    <Link href={`/app/checklist?id=${list.id}&edit=1`} className="text-accent hover:underline">
                      Edit as new version
                    </Link>
                  </p>
                </div>
              </section>

              {chart ? (
                <section className="card" aria-labelledby="examples-title">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 id="examples-title" className="text-lg font-medium">
                        Examples
                      </h3>
                      <p className="text-sm text-ink/70">Show Edge 1 to 6 charts. Mark each as a good or bad example.</p>
                    </div>
                    <span className="tag tag-neutral tabular-nums">
                      {examples.length} of {MAX}
                    </span>
                  </div>

                  <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                    {examples.map((ex) => (
                      <ExampleCard key={ex.id} ex={ex} onChanged={load} />
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button type="button" className="btn btn-main btn-sm" onClick={() => setAdding(true)} disabled={examples.length >= MAX}>
                      <IconPlus className="h-4 w-4" /> Add example
                    </button>
                    <span className="text-sm text-muted">
                      {examples.length >= MAX ? "This rule has 6 examples, the most allowed." : "PNG or JPG. Hide account numbers before you upload."}
                    </span>
                  </div>
                </section>
              ) : (
                <section className="card">
                  <h3 className="text-lg font-medium">How Edge checks it</h3>
                  <p className="mt-1 text-sm text-ink/80">{rule.reads}</p>
                  <p className="mt-2 text-sm text-muted">This rule doesn&apos;t need chart examples.</p>
                </section>
              )}
            </div>

            {chart && (
              <aside className="card" aria-labelledby="coverage-title">
                <h3 id="coverage-title" className="text-sm text-muted">
                  Coverage
                </h3>
                <p className="mt-2 text-xl font-medium tabular-nums tracking-[-0.02em]">
                  {examples.length} of {MAX} examples
                </p>
                <ul className="mt-4 grid gap-2.5">
                  <Check done={good > 0}>One good example</Check>
                  <Check done={bad > 0}>One bad example</Check>
                  <Check done={timeframes >= 2}>A second timeframe</Check>
                  <Check done={allConfirmed}>Reading confirmed on each</Check>
                </ul>
                <p className="mt-4 text-xs text-muted">Different timeframes and market conditions help Edge read your rule the way you do.</p>
              </aside>
            )}
          </div>
        )}
      </div>

      {adding && list && rule && (
        <AddExample
          edgeId={list.id}
          itemKey={rule.itemKey}
          ruleText={rule.text}
          onClose={() => setAdding(false)}
          onSaved={async () => {
            setAdding(false);
            await load();
          }}
        />
      )}
    </AppFrame>
  );
}

/** Figma 43: one example with Good / Bad, whether its reading is confirmed, Edge's reading, Confirm and Edit. */
function ExampleCard({ ex, onChanged }: { ex: Example; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(ex.interpretation_text ?? "");
  const [busy, setBusy] = useState(false);

  async function confirm(corrected?: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/evidence/${ex.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corrected ? { action: "confirm", text: corrected } : { action: "confirm" }),
      });
      if (res.status === 401) return handleSessionExpired();
      if (!res.ok) throw new Error();
      setEditing(false);
      await onChanged();
      toast.success(corrected ? "Reading corrected and confirmed." : "Reading confirmed.");
    } catch {
      toast.error("We could not save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const goodEx = ex.polarity === "valid";
  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/evidence/${ex.id}/file`} alt={`${goodEx ? "Good" : "Bad"} example chart`} loading="lazy" className="aspect-[16/9] w-full border-b border-line bg-panel object-cover" />
      <div className="grid gap-2.5 p-4">
        <div className="flex flex-wrap gap-2">
          <span className={`tag ${goodEx ? "tag-pass" : "tag-fail"}`}>
            {goodEx ? <IconCheckCircle /> : <IconXCircle />} {goodEx ? "Good example" : "Bad example"}
          </span>
          <span className={`tag ${ex.confirmed ? "tag-pass" : "tag-maybe"}`}>{ex.confirmed ? "Reading confirmed" : "Reading not confirmed"}</span>
        </div>
        <p className="text-xs text-muted">How Edge reads this</p>
        {editing ? (
          <>
            <label htmlFor={`fix-${ex.id}`} className="sr-only">
              Correct the reading
            </label>
            <textarea id={`fix-${ex.id}`} className="input min-h-[90px] text-sm" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-main btn-sm" disabled={busy || !text.trim()} onClick={() => void confirm(text.trim())}>
                Save and confirm
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed">{ex.interpretation_text}</p>
            <div className="flex flex-wrap gap-2">
              {!ex.confirmed && (
                <button type="button" className="btn btn-main btn-sm" disabled={busy} onClick={() => void confirm()}>
                  <IconCheck className="h-4 w-4" /> Confirm reading
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={() => {
                  setText(ex.interpretation_text ?? "");
                  setEditing(true);
                }}
              >
                <IconPencil /> Edit
              </button>
            </div>
          </>
        )}
      </div>
    </li>
  );
}
