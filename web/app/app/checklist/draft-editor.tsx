"use client";

/**
 * Editing the open draft on the Checklist page (Task D2, Figma 46; PR-CL-2,
 * PR-CL-3). The approved version stays locked and active; every edit here is
 * saved at once into the draft (the next version) through the same endpoint
 * the chat's checklist card uses (PATCH /api/chats/[id]/draft).
 *
 * Rules can be reworded, switched between Hard gate and Preference, or removed.
 * Review changes opens the comparison with the active version (Task D3).
 * New rules are described in the chat, so each one quotes the trader's own
 * words (REQ-LLM-3). Discard draft puts the draft back to a copy of the active
 * version.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconPencil, IconPlus, IconTrash, IconX } from "../../_components/icons";
import { toast } from "../../_components/toaster";
import { handleSessionExpired } from "@/lib/client-auth";
import type { ChecklistView, DraftRuleView, DraftView } from "@/lib/checklist-view";
import { GROUP_LABEL, GROUP_ORDER, chatHref } from "./shared";

const CHANGE_TAG: Record<DraftRuleView["change"], string | null> = { same: null, changed: "Changed", new: "New" };

/** "Draft version 3. 1 rule changed and 1 added." (Figma 46) */
export function changeSummary(d: DraftView): string {
  const parts = [
    d.counts.changed ? `${d.counts.changed} rule${d.counts.changed === 1 ? "" : "s"} changed` : "",
    d.counts.added ? `${d.counts.added} added` : "",
    d.counts.removed ? `${d.counts.removed} removed` : "",
  ].filter(Boolean);
  if (parts.length === 0) return `Draft version ${d.versionNumber}. No changes yet.`;
  const last = parts.pop();
  return `Draft version ${d.versionNumber}. ${parts.length ? `${parts.join(", ")} and ${last}` : last}.`;
}

async function failure(res: Response, fallback: string): Promise<Error> {
  const d = await res.json().catch(() => ({}));
  return new Error(d.error || fallback);
}

export function DraftEditor({
  list,
  draft,
  onChanged,
  onDone,
  onReview,
}: {
  list: ChecklistView;
  draft: DraftView;
  onChanged: () => Promise<void>;
  onDone: () => void;
  /** Compare the draft with the active version, then approve (Task D3). */
  onReview: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const activeNumber = list.active?.versionNumber;
  const changes = draft.counts.changed + draft.counts.added + draft.counts.removed;

  async function save(rules: DraftRuleView[], done?: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/chats/${list.chatId}/draft`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: rules.map((r) => ({ id: r.id, text: r.text, hard_gate: r.hardGate, category: r.category })) }),
      });
      if (res.status === 401) return handleSessionExpired();
      if (!res.ok) throw await failure(res, "We could not save that. Try again.");
      await onChanged();
      if (done) toast.success(done);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "We could not save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const update = (id: string, patch: Partial<DraftRuleView>) => draft.rules.map((r) => (r.id === id ? { ...r, ...patch } : r));

  async function saveText(id: string) {
    const t = text.trim();
    setEditingId(null);
    if (!t || t === draft.rules.find((r) => r.id === id)?.text) return;
    await save(update(id, { text: t }), "Rule updated.");
  }

  async function discard() {
    setBusy(true);
    try {
      const res = await fetch(`/api/checklists/${list.id}/discard-draft`, { method: "POST" });
      if (res.status === 401) return handleSessionExpired();
      if (!res.ok) throw await failure(res, "We could not discard the draft. Try again.");
      await onChanged();
      setDiscarding(false);
      onDone();
      toast.success(`Draft discarded. Version ${activeNumber} is unchanged.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "We could not discard the draft. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const groups = GROUP_ORDER.map((category) => ({ category, rules: draft.rules.filter((r) => r.category === category) })).filter(
    (g) => g.rules.length > 0
  );

  return (
    <div className="grid gap-5">
      <section className="card flex flex-wrap items-center gap-3" aria-label="Editing">
        <p className="min-w-0 flex-1 basis-[16rem] text-sm">
          <b className="font-medium">Editing version {draft.versionNumber}.</b>{" "}
          <span className="text-ink/75">Version {activeNumber} stays active until you approve.</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" onClick={onDone} disabled={busy}>
            Stop editing
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setDiscarding(true)} disabled={busy || changes === 0}>
            <IconTrash /> Discard draft
          </button>
          <button
            type="button"
            className="btn btn-main btn-sm"
            onClick={onReview}
            disabled={busy || changes === 0}
            title={changes === 0 ? "Make a change first" : undefined}
          >
            Review changes
          </button>
        </div>
      </section>

      <section className="card overflow-hidden p-0" aria-labelledby="draft-title">
        <div className="flex flex-wrap items-center gap-3 border-b border-line/70 px-5 py-3.5">
          <p id="draft-title" className="min-w-0 flex-1 text-sm" aria-live="polite">
            {changeSummary(draft)}
          </p>
          <span className="tag tag-maybe">Not active yet</span>
        </div>

        {groups.map((g) => (
          <div key={g.category} role="group" aria-labelledby={`dgroup-${g.category}`}>
            <h3
              id={`dgroup-${g.category}`}
              className="border-b border-line/70 px-5 pt-4 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted"
            >
              {GROUP_LABEL[g.category]}
            </h3>
            <ul>
              {g.rules.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line/70 px-5 py-3.5 last:border-b-0">
                  <div className="min-w-0 flex-1 basis-[16rem]">
                    {editingId === r.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor={`rule-${r.id}`} className="sr-only">
                          Rule wording
                        </label>
                        <input
                          id={`rule-${r.id}`}
                          className="input min-w-0 flex-1 py-1.5 text-sm"
                          value={text}
                          maxLength={240}
                          autoFocus
                          onChange={(e) => setText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void saveText(r.id);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                        />
                        <button type="button" className="btn btn-main btn-sm" onClick={() => void saveText(r.id)} disabled={busy || !text.trim()}>
                          Save
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <p className="font-medium leading-snug">{r.text}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {CHANGE_TAG[r.change] && <span className="tag tag-pass">{CHANGE_TAG[r.change]}</span>}
                    <button
                      type="button"
                      className="tag tag-neutral cursor-pointer hover:text-ink disabled:cursor-wait"
                      onClick={() => void save(update(r.id, { hardGate: !r.hardGate }))}
                      disabled={busy}
                      aria-label={`${r.hardGate ? "Hard gate" : "Preference"}. Change to ${r.hardGate ? "a preference" : "a hard gate"}`}
                      title={r.hardGate ? "Make this a preference" : "Make this a hard gate"}
                    >
                      {r.hardGate ? "Hard gate" : "Preference"}
                    </button>
                    {editingId !== r.id && (
                      <button
                        type="button"
                        className="icon-btn h-8 w-8"
                        onClick={() => {
                          setText(r.text);
                          setEditingId(r.id);
                        }}
                        disabled={busy}
                        aria-label={`Edit the wording of: ${r.text}`}
                      >
                        <IconPencil />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn h-8 w-8"
                      onClick={() => void save(draft.rules.filter((x) => x.id !== r.id), "Rule removed from the draft.")}
                      disabled={busy || draft.rules.length <= 1}
                      aria-label={`Remove from the draft: ${r.text}`}
                      title={draft.rules.length <= 1 ? "A checklist needs at least one rule" : "Remove from the draft"}
                    >
                      <IconTrash />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {draft.removed.length > 0 && (
          <div className="border-t border-line/70 px-5 py-3.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">Removed</p>
            <ul className="mt-2 grid gap-1.5">
              {draft.removed.map((r) => (
                <li key={r.itemKey} className="flex items-center gap-2 text-sm text-ink/60">
                  <IconX className="h-3.5 w-3.5 shrink-0 text-fail" />
                  <span className="line-through">{r.text}</span>
                  <span className="sr-only">(removed in this draft)</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">Discard the draft to bring removed rules back.</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/70 px-5 py-4 text-sm">
          <Link href={chatHref(list, true)} className="chip-btn py-1.5">
            <IconPlus className="h-3.5 w-3.5" /> Add a rule
          </Link>
          <span className="text-muted">Describe it to Edge in chat, so the rule quotes your own words.</span>
        </div>
      </section>

      {discarding && (
        <ConfirmDialog
          title="Discard this draft?"
          danger
          busy={busy}
          onCancel={() => setDiscarding(false)}
          cancelText="Keep editing"
          confirmText="Discard draft"
          onConfirm={() => void discard()}
        >
          <p className="text-sm text-ink/80">
            Your changes to version {draft.versionNumber} are removed. Version {activeNumber} stays active and does not change.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

/** A small confirm dialog (Figma 45's "Create a new version?", and Discard draft). Escape cancels. */
export function ConfirmDialog({
  title,
  children,
  cancelText,
  confirmText,
  onCancel,
  onConfirm,
  danger,
  busy,
  confirmDisabled,
}: {
  title: string;
  children: React.ReactNode;
  cancelText: string;
  confirmText: string;
  onCancel: () => void;
  onConfirm: () => void;
  danger?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-[520px] rounded-t-[20px] border border-line bg-[linear-gradient(180deg,var(--color-card-a),var(--color-card-b))] p-6 text-ink shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)] sm:rounded-[20px]"
      >
        <h2 id="confirm-title" className="text-xl font-medium">
          {title}
        </h2>
        <div className="mt-3">{children}</div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" className="btn" onClick={onCancel} disabled={busy} autoFocus>
            {cancelText}
          </button>
          <button
            type="button"
            className={`btn whitespace-nowrap ${danger ? "btn-danger" : "btn-main"}`}
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
          >
            {busy ? "Working…" : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
