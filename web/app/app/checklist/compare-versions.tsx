"use client";

/**
 * Compare versions and approve (Task D3, Figma 47 and 48; PR-CL-3).
 *
 * The active version and the open draft side by side, rule by rule, grouped
 * like the checklist: Same, Changed, Added or Not in this version. Each change
 * is said in words with an icon, never by colour alone. Approving goes through
 * the chat's approve endpoint (POST /api/chats/[id]/approve), the trader's
 * explicit action: the draft becomes the active, locked version and the old
 * one moves to the version history.
 */
import { useState } from "react";
import { IconCheck, IconPlus, IconX } from "../../_components/icons";
import { toast } from "../../_components/toaster";
import { handleSessionExpired } from "@/lib/client-auth";
import type { ChecklistView, DraftView } from "@/lib/checklist-view";
import type { Category } from "@/lib/edge-builder";
import { ConfirmDialog } from "./draft-editor";
import { GROUP_LABEL, GROUP_ORDER } from "./shared";

type Change = "same" | "changed" | "added" | "removed";

interface Row {
  key: string;
  category: Category;
  before: string | null;
  after: string | null;
  /** "Hard gate → Preference", when only the tag changed or as well as the words. */
  tagChange: string | null;
  change: Change;
}

const tag = (hard: boolean) => (hard ? "Hard gate" : "Preference");

/** One row per rule, in draft order, with removed rules where they used to be grouped. */
export function compareRows(draft: DraftView): Row[] {
  const rows: Row[] = draft.rules.map((r) => ({
    key: r.itemKey,
    category: r.category,
    before: r.before?.text ?? null,
    after: r.text,
    tagChange: r.before && r.before.hardGate !== r.hardGate ? `${tag(r.before.hardGate)} → ${tag(r.hardGate)}` : null,
    change: r.change === "new" ? "added" : r.change,
  }));
  for (const r of draft.removed) {
    rows.push({ key: r.itemKey, category: r.category, before: r.text, after: null, tagChange: null, change: "removed" });
  }
  return rows;
}

const CHANGE: Record<Change, { label: string; className: string; Icon: typeof IconCheck | null }> = {
  same: { label: "Same", className: "tag tag-neutral", Icon: null },
  changed: { label: "Changed", className: "tag tag-maybe", Icon: null },
  added: { label: "Added", className: "tag tag-pass", Icon: IconPlus },
  removed: { label: "Removed", className: "tag tag-fail", Icon: IconX },
};

function ChangeTag({ change }: { change: Change }) {
  const c = CHANGE[change];
  return (
    <span className={c.className}>
      {c.Icon ? <c.Icon className="h-3.5 w-3.5" /> : change === "changed" ? <span aria-hidden>≠</span> : <span aria-hidden>=</span>}
      {c.label}
    </span>
  );
}

export function CompareVersions({
  list,
  draft,
  onBack,
  onApproved,
}: {
  list: ChecklistView;
  draft: DraftView;
  onBack: () => void;
  onApproved: () => Promise<void>;
}) {
  const [approving, setApproving] = useState(false);
  const activeNumber = list.active?.versionNumber;
  const rows = compareRows(draft);
  const unchanged = rows.filter((r) => r.change === "same").length;
  const changes = draft.counts.changed + draft.counts.added + draft.counts.removed;
  const groups = GROUP_ORDER.map((category) => ({ category, rows: rows.filter((r) => r.category === category) })).filter((g) => g.rows.length > 0);

  const counts: Array<[string, number]> = [
    ["changed", draft.counts.changed],
    ["added", draft.counts.added],
    ["removed", draft.counts.removed],
    ["unchanged", unchanged],
  ];

  return (
    <div className="grid gap-5">
      <section className="card flex flex-wrap items-center gap-3" aria-labelledby="compare-title">
        <div className="min-w-0 flex-1 basis-[16rem]">
          <h2 id="compare-title" className="text-lg font-medium tracking-[-0.02em]">
            Compare versions
          </h2>
          <p className="mt-0.5 text-sm text-ink/75">
            Active version {activeNumber} and draft version {draft.versionNumber}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" onClick={onBack}>
            Back to editing
          </button>
          <button type="button" className="btn btn-main btn-sm" onClick={() => setApproving(true)} disabled={changes === 0}>
            Approve version {draft.versionNumber}
          </button>
        </div>
        <ul className="flex w-full flex-wrap gap-2" aria-label="Summary of changes">
          {counts.map(([label, n]) => (
            <li key={label} className="rounded-full border border-line bg-panel px-3 py-1 text-xs tabular-nums">
              <b className="font-medium">{n}</b> {label}
            </li>
          ))}
        </ul>
      </section>

      {/* Phone: one card per rule; wider screens: the Figma 47 table. */}
      <ul className="grid gap-3 sm:hidden" aria-label="Rules in both versions">
        {groups.map((g) =>
          g.rows.map((r) => (
            <li key={`m-${g.category}-${r.key}`} className="card grid gap-2 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">{GROUP_LABEL[g.category]}</span>
                <ChangeTag change={r.change} />
              </div>
              {r.change === "same" ? (
                <p>{r.after}</p>
              ) : (
                <>
                  <p>
                    <span className="block text-xs text-muted">Active version {activeNumber}</span>
                    {r.before ?? <span className="text-muted">Not in this version</span>}
                  </p>
                  <p>
                    <span className="block text-xs text-muted">Draft version {draft.versionNumber}</span>
                    {r.after == null ? <span className="text-muted">Not in this version</span> : <span className="font-medium">{r.after}</span>}
                    {r.tagChange && <span className="mt-1 block text-xs text-muted">{r.tagChange}</span>}
                  </p>
                </>
              )}
            </li>
          ))
        )}
      </ul>

      <section className="card hidden overflow-x-auto p-0 sm:block" aria-label="Rules in both versions">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line/70 text-[11px] uppercase tracking-[0.12em] text-muted">
              <th scope="col" className="px-5 py-3 font-medium">
                Group
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                Active version {activeNumber}
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                Draft version {draft.versionNumber}
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Change
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) =>
              g.rows.map((r, i) => (
                <tr key={`${g.category}-${r.key}`} className="border-b border-line/70 align-top last:border-b-0">
                  <th scope="row" className="px-5 py-3.5 font-normal text-muted">
                    {i === 0 ? GROUP_LABEL[g.category] : <span className="sr-only">{GROUP_LABEL[g.category]}</span>}
                  </th>
                  <td className="px-3 py-3.5">
                    {r.before ?? <span className="text-muted">Not in this version</span>}
                  </td>
                  <td className="px-3 py-3.5">
                    {r.after == null ? (
                      <span className="text-muted">Not in this version</span>
                    ) : r.change === "same" ? (
                      <span className="text-ink/70">{r.after}</span>
                    ) : (
                      <span className="font-medium">{r.after}</span>
                    )}
                    {r.tagChange && <span className="mt-1 block text-xs text-muted">{r.tagChange}</span>}
                  </td>
                  <td className="px-5 py-3.5">
                    <ChangeTag change={r.change} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {approving && (
        <ApproveDialog list={list} draft={draft} onCancel={() => setApproving(false)} onApproved={onApproved} />
      )}
    </div>
  );
}

/** Figma 48: what approving does, the rule counts, rules still needing examples, and an explicit confirmation. */
function ApproveDialog({
  list,
  draft,
  onCancel,
  onApproved,
}: {
  list: ChecklistView;
  draft: DraftView;
  onCancel: () => void;
  onApproved: () => Promise<void>;
}) {
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const hard = draft.rules.filter((r) => r.hardGate).length;
  const needExamples = draft.rules.filter((r) => !r.ready).length;

  async function approve() {
    if (!read) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/chats/${list.chatId}/approve`, { method: "POST" });
      if (res.status === 401) return handleSessionExpired();
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "We could not approve this version. Try again.");
      }
      await onApproved();
      toast.success(`Version ${draft.versionNumber} approved. Edge uses it for every new check.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "We could not approve this version. Try again.");
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title={`Approve version ${draft.versionNumber}?`}
      cancelText="Cancel"
      confirmText={`Approve version ${draft.versionNumber}`}
      onCancel={onCancel}
      onConfirm={() => void approve()}
      busy={busy}
      confirmDisabled={!read}
    >
      <p className="text-sm text-ink/80">
        Edge will use it for every new check. Version {list.active?.versionNumber} moves to your version history.
      </p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {(
          [
            ["Rules", draft.rules.length],
            [hard === 1 ? "Hard gate" : "Hard gates", hard],
            [draft.rules.length - hard === 1 ? "Preference" : "Preferences", draft.rules.length - hard],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="rounded-xl border border-line bg-panel px-2 py-3">
            <dd className="text-xl font-medium tabular-nums">{n}</dd>
            <dt className="text-xs text-muted">{label}</dt>
          </div>
        ))}
      </dl>
      {needExamples > 0 && (
        <p className="mt-4 rounded-xl border border-maybe/40 bg-warn-bg px-3 py-2.5 text-sm text-ink/85">
          {needExamples === 1 ? "1 rule still needs examples." : `${needExamples} rules still need examples.`} You can add them after
          approving. Until then, Edge marks {needExamples === 1 ? "that rule" : "those rules"} as Needs evidence.
        </p>
      )}
      <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm">
        <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]" />
        I have read the rules and want to approve this version.
      </label>
    </ConfirmDialog>
  );
}
