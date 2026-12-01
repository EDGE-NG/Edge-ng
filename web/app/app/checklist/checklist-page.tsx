"use client";

/**
 * Checklist page (Task D1, Figma 41 and 42; PRD 4.1, 4.2, PR-CL-3).
 *
 * The active version of a checklist, grouped by Context, Entry,
 * Confirmation and Risk. Each rule shows how Edge checks it, its Hard gate
 * or Preference tag, and its examples. The side shows readiness (a rule is
 * ready when it has one example the trader confirmed) and the version,
 * which is locked once approved. Drafts waiting for approval are counted.
 *
 * With no checklist yet: "Write your first checklist" (Figma 42), which
 * opens the chat where the plan becomes a checklist.
 *
 * Editing as a new version (D2), comparing versions (D3) and the rule
 * detail (D4) build on this page; until then they open the chat.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import AppFrame from "../../_components/app-frame";
import Dropdown from "../../_components/dropdown";
import { IconCheck, IconChecklist, IconPlus } from "../../_components/icons";
import { EXAMPLES } from "../../checklist/examples";
import { handleSessionExpired } from "@/lib/client-auth";
import type { ChecklistView, RuleView } from "@/lib/checklist-view";
import type { Category } from "@/lib/edge-builder";

/** Figma 41: Context first, then Entry, Confirmation and Risk. Invalidation and Notes follow when used. */
const GROUP_ORDER: Category[] = ["context", "entry", "confirmation", "risk", "invalidation", "note"];
const GROUP_LABEL: Record<Category, string> = {
  context: "Context",
  entry: "Entry",
  confirmation: "Confirmation",
  risk: "Risk",
  invalidation: "Invalidation",
  note: "Notes",
};

function approvedOn(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** Where editing happens today: the checklist's conversation (D2 brings it onto this page). */
function chatHref(c: ChecklistView): string {
  return c.chatId ? `/checklist?c=${c.chatId}` : "/checklist?new=1";
}

export default function ChecklistPage() {
  const [lists, setLists] = useState<ChecklistView[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/checklists");
        if (res.status === 401) return handleSessionExpired();
        const d = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) return setError(d.error || "Couldn't load your checklist.");
        const all = (d.checklists ?? []) as ChecklistView[];
        setLists(all);
        const wanted = new URLSearchParams(window.location.search).get("id");
        setSelected(all.find((c) => c.id === wanted)?.id ?? all.find((c) => c.active)?.id ?? all[0]?.id ?? null);
      } catch {
        if (alive) setError("Couldn't load your checklist. Check your connection.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  function choose(id: string) {
    setSelected(id);
    window.history.replaceState(null, "", `/app/checklist?id=${id}`);
  }

  const list = lists?.find((c) => c.id === selected) ?? null;

  return (
    <AppFrame
      active="checklist"
      title="Checklist"
      actions={
        list ? (
          <Link href={chatHref(list)} className="btn btn-sm">
            Edit as new version
          </Link>
        ) : undefined
      }
    >
      <div className="mx-auto w-full max-w-[1100px] px-4 py-8 sm:px-6">
        <p className="mb-6 text-sm text-muted">The rules Edge checks every trade against.</p>
        {error && (
          <p role="alert" className="mb-4 text-sm text-fail">
            {error}
          </p>
        )}
        {!lists ? (
          !error && <p className="text-sm text-muted">Loading your checklist…</p>
        ) : !list ? (
          <FirstChecklist />
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              {lists.length > 1 ? (
                <Dropdown
                  value={list.id}
                  onChange={choose}
                  options={lists.map((c) => ({ value: c.id, label: c.name }))}
                  className="w-[240px]"
                  ariaLabel="Checklist"
                />
              ) : (
                <h2 className="text-lg font-medium tracking-[-0.02em]">{list.name}</h2>
              )}
              {list.active ? (
                <span className="tag tag-pass">Version {list.active.versionNumber} · Active</span>
              ) : (
                <span className="tag tag-maybe">Not approved yet</span>
              )}
              <Link href="/checklist?new=1" className="chip-btn py-1 text-xs">
                <IconPlus className="h-3.5 w-3.5" /> New checklist
              </Link>
              {list.drafts.length > 0 && list.active && (
                <p className="ml-auto text-sm text-muted">
                  {list.drafts.length === 1 ? "1 draft waiting" : `${list.drafts.length} drafts waiting`}{" "}
                  <Link href={chatHref(list)} className="text-accent hover:underline">
                    Open draft
                  </Link>
                </p>
              )}
            </div>

            {list.active ? <ActiveVersion list={list} /> : <DraftOnly list={list} />}
          </>
        )}
      </div>
    </AppFrame>
  );
}

/* ------------------------------------------------------- active version --- */

function ActiveVersion({ list }: { list: ChecklistView }) {
  const groups = GROUP_ORDER.map((category) => ({ category, rules: list.rules.filter((r) => r.category === category) })).filter(
    (g) => g.rules.length > 0
  );
  const { ready, total } = list.readiness;
  const approved = approvedOn(list.active?.approvedAt ?? null);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="card overflow-hidden p-0" aria-label="Rules">
        {groups.map((g) => (
          <div key={g.category} role="group" aria-labelledby={`group-${g.category}`}>
            <h3
              id={`group-${g.category}`}
              className="border-b border-line/70 px-5 pt-4 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted"
            >
              {GROUP_LABEL[g.category]}
            </h3>
            <ul>
              {g.rules.map((r) => (
                <RuleRow key={r.itemKey} rule={r} />
              ))}
            </ul>
          </div>
        ))}
        {groups.length === 0 && <p className="p-5 text-sm text-muted">This version has no rules.</p>}
      </section>

      <aside className="grid gap-5">
        <section className="card" aria-labelledby="readiness">
          <p id="readiness" className="text-sm text-muted">
            Readiness
          </p>
          <p className="mt-2 text-xl font-medium tracking-[-0.02em]">
            {ready} of {total} rule{total === 1 ? "" : "s"} ready
          </p>
          <div
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-track"
            role="progressbar"
            aria-label="Rules ready"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={ready}
          >
            <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: total ? `${(ready / total) * 100}%` : "0%" }} />
          </div>
          <p className="mt-3 text-sm text-ink/70">A rule is ready when it has one example you confirmed.</p>
          {ready < total ? (
            <Link href="/app/evidence" className="btn btn-main btn-sm mt-4">
              Add missing examples
            </Link>
          ) : (
            <p className="mt-4 flex items-center gap-1.5 text-sm text-accent">
              <IconCheck className="h-4 w-4" /> Every rule is ready.
            </p>
          )}
        </section>

        <section className="card" aria-labelledby="version">
          <p id="version" className="text-sm text-muted">
            Version
          </p>
          <p className="mt-2 flex items-center gap-2.5 text-xl font-medium tracking-[-0.02em]">
            Version {list.active!.versionNumber} <span className="tag tag-pass">Active</span>
          </p>
          <p className="mt-3 text-sm text-ink/70">
            {approved ? `Approved ${approved}. ` : ""}Rule text is locked. Edits create a new version.
          </p>
        </section>
      </aside>
    </div>
  );
}

/** Examples pill: never colour alone (icon or dot plus text, WCAG 2.2 AA). */
function ExamplesPill({ rule }: { rule: RuleView }) {
  if (rule.mode === "code") return <span className="tag tag-neutral">Calculated</span>;
  if (rule.mode === "session") return <span className="tag tag-neutral">From the clock</span>;
  if (rule.mode === "trader") return <span className="tag tag-neutral">You confirm</span>;
  if (rule.confirmed > 0) {
    return (
      <span className="tag tag-pass">
        {rule.confirmed} example{rule.confirmed === 1 ? "" : "s"}
      </span>
    );
  }
  const toConfirm = rule.examples;
  return (
    <span className="tag tag-neutral text-ink/85">
      <span className="h-1.5 w-1.5 rounded-full bg-maybe" aria-hidden />
      {toConfirm > 0 ? `${toConfirm} to confirm` : "Needs examples"}
    </span>
  );
}

function RuleRow({ rule }: { rule: RuleView }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line/70 px-5 py-3.5 last:border-b-0">
      <div className="min-w-0 flex-1 basis-[16rem]">
        <p className="font-medium leading-snug">{rule.text}</p>
        <p className="mt-0.5 text-[13px] text-muted">{rule.reads}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="tag tag-neutral">{rule.hardGate ? "Hard gate" : "Preference"}</span>
        <ExamplesPill rule={rule} />
      </div>
    </li>
  );
}

/* ---------------------------------------------------------- other states --- */

/** A checklist that was drafted but never approved. */
function DraftOnly({ list }: { list: ChecklistView }) {
  return (
    <section className="card p-8 text-center">
      <h2 className="text-xl font-medium tracking-[-0.02em]">Approve your checklist to start using it</h2>
      <p className="mx-auto mt-2 max-w-[32em] text-sm text-ink/75">
        Edge checks trades against an approved version only. Review the draft in your conversation and approve it when
        it matches your plan.
      </p>
      <Link href={chatHref(list)} className="btn btn-main btn-sm mt-6">
        Review the draft
      </Link>
    </section>
  );
}

/** Figma 42: no checklist yet. */
function FirstChecklist() {
  return (
    <section className="card px-6 py-14 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-line bg-panel text-ink/80">
        <IconChecklist className="h-5 w-5" />
      </span>
      <h2 className="mt-5 text-xl font-medium tracking-[-0.02em]">Write your first checklist</h2>
      <p className="mx-auto mt-2 max-w-[30em] text-sm text-ink/70">
        Describe your plan in your own words. Edge turns it into rules you review and approve.
      </p>
      <Link href="/checklist?new=1" className="btn btn-main mt-6">
        Describe my plan
      </Link>
      <p className="mt-8 text-sm text-muted">Or start from an example</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {EXAMPLES.map((ex, i) => (
          <Link key={ex.label} href={`/checklist?new=1&example=${i}`} className="chip-btn">
            {ex.label}
          </Link>
        ))}
      </div>
    </section>
  );
}
