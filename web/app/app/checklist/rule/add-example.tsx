"use client";

import NoticeBanner from "../../../_components/notice-banner";

/**
 * Add an example from a rule (Task D4, Figma 44; PR-EV-1, PR-EV-3).
 *
 * Choose a chart and whether it is a good or bad example; Edge reads it
 * (POST /api/evidence, the existing upload). The trader then confirms the
 * reading ("This matches what I mean.") or corrects it, and Save example
 * confirms it (PATCH /api/evidence/[id]). Cancelling after Edge has read the
 * chart takes the unconfirmed example back out (DELETE), so nothing is left
 * half-added.
 */
import { useEffect, useRef, useState } from "react";
import { IconCheckCircle, IconImages, IconX, IconXCircle } from "../../../_components/icons";
import { toast } from "../../../_components/toaster";
import { handleSessionExpired } from "@/lib/client-auth";
import { useDialogFocus } from "../use-dialog-focus";

export interface Example {
  id: string;
  item_key: string;
  polarity: "valid" | "invalid";
  status: string;
  interpretation_text: string | null;
  reading: { timeframe: string | null; instrument: string | null; problem: string | null; sensitive_info: boolean } | null;
  confirmed: boolean;
  created_at: string;
}

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function AddExample({
  edgeId,
  itemKey,
  ruleText,
  onClose,
  onSaved,
}: {
  edgeId: string;
  itemKey: string;
  ruleText: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [polarity, setPolarity] = useState<"valid" | "invalid" | null>(null);
  const [reading, setReading] = useState<Example | null>(null);
  const [text, setText] = useState("");
  const [matches, setMatches] = useState(false);
  const [busy, setBusy] = useState<"" | "read" | "save" | "cancel">("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box);

  function pick(f: File | null | undefined) {
    setError("");
    if (!f) return;
    if (!TYPES.includes(f.type)) return setError("This file type is not supported. Use a PNG or JPG screenshot of your chart.");
    if (f.size > MAX_BYTES) return setError("This file is too large. The limit is 10 MB.");
    setFile(f);
  }

  async function read() {
    if (!file || !polarity) return;
    setBusy("read");
    setError("");
    try {
      const fd = new FormData();
      fd.append("edgeId", edgeId);
      fd.append("itemKey", itemKey);
      fd.append("polarity", polarity);
      fd.append("file", file);
      const res = await fetch("/api/evidence", { method: "POST", body: fd });
      if (res.status === 401) return handleSessionExpired();
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Edge couldn't read that chart. Try again.");
      const ex = d.image as Example;
      setReading(ex);
      setText(ex.interpretation_text ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Edge couldn't read that chart. Try again.");
    } finally {
      setBusy("");
    }
  }

  async function save() {
    if (!reading) return;
    setBusy("save");
    try {
      const corrected = !matches && text.trim() && text.trim() !== reading.interpretation_text ? text.trim() : null;
      const res = await fetch(`/api/evidence/${reading.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corrected ? { action: "confirm", text: corrected } : { action: "confirm" }),
      });
      if (res.status === 401) return handleSessionExpired();
      if (!res.ok) throw new Error();
      await onSaved();
      toast.success("Example saved. Edge uses it when it checks this rule.");
    } catch {
      setError("We could not save the example. Try again.");
      setBusy("");
    }
  }

  /** Cancel: an example Edge has read but the trader didn't save is taken back out. */
  async function cancel() {
    if (reading) {
      setBusy("cancel");
      await fetch(`/api/evidence/${reading.id}`, { method: "DELETE" }).catch(() => undefined);
    }
    onClose();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && void cancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const canSave = Boolean(reading) && (matches || Boolean(text.trim() && text.trim() !== reading?.interpretation_text));

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && void cancel()}
    >
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-title"
        className="max-h-[94dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[20px] border border-line bg-[linear-gradient(180deg,var(--color-card-a),var(--color-card-b))] p-6 text-ink shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)] sm:rounded-[20px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-title" className="text-xl font-medium">
              Add an example
            </h2>
            <p className="mt-1 text-sm text-ink/70">Rule: {ruleText}</p>
          </div>
          <button type="button" className="icon-btn shrink-0" onClick={() => void cancel()} aria-label="Close" disabled={busy !== ""}>
            <IconX />
          </button>
        </div>

        <div className="mt-5">
          {file ? (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-panel px-3 py-2.5 text-sm">
              <IconImages className="h-4 w-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{size(file.size)}</span>
              {!reading && (
                <button type="button" className="text-sm text-accent hover:underline" onClick={() => input.current?.click()} disabled={busy !== ""}>
                  Replace
                </button>
              )}
            </div>
          ) : (
            <div
              className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-7 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pick(e.dataTransfer.files?.[0]);
              }}
            >
              <p className="font-medium">Drop a chart screenshot here</p>
              <p className="mt-1 text-sm text-ink/70">or browse your files. PNG or JPG, up to 10 MB.</p>
              <button type="button" className="btn btn-sm mt-4" onClick={() => input.current?.click()}>
                Browse files
              </button>
            </div>
          )}
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <fieldset className="mt-5" disabled={Boolean(reading) || busy !== ""}>
          <legend className="mb-2 text-sm font-medium">This chart is a</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["valid", "invalid"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={polarity === p}
                onClick={() => setPolarity(p)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                  polarity === p ? (p === "valid" ? "border-pass bg-pass-bg text-pass" : "border-fail bg-err-bg text-fail") : "border-line text-ink/80"
                }`}
              >
                {p === "valid" ? <IconCheckCircle className="h-4 w-4" /> : <IconXCircle className="h-4 w-4" />}
                {p === "valid" ? "Good example" : "Bad example"}
              </button>
            ))}
          </div>
        </fieldset>

        {reading && (
          <div className="mt-5 rounded-xl border border-line bg-panel p-4">
            <p className="text-xs text-muted">How Edge reads it</p>
            {matches ? (
              <p className="mt-1 text-sm leading-relaxed">{reading.interpretation_text}</p>
            ) : (
              <>
                <label htmlFor="add-reading" className="sr-only">
                  Edge&apos;s reading; correct it if it is wrong
                </label>
                <textarea id="add-reading" className="input mt-1.5 min-h-[90px] text-sm" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
                <p className="mt-1 text-xs text-muted">If Edge got it wrong, correct it in your own words.</p>
              </>
            )}
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={matches} onChange={(e) => setMatches(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
              This matches what I mean.
            </label>
            {reading.reading?.sensitive_info && (
              <p className="mt-3 rounded-lg bg-err-bg px-3 py-2 text-sm text-fail">Account details may be visible in this chart. Cancel and upload a cropped screenshot.</p>
            )}
          </div>
        )}

        <p className="mt-4 text-sm text-maybe">Hide account numbers before you upload.</p>
        {error && <NoticeBanner tone="error" className="mt-3">{error}</NoticeBanner>}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" className="btn" onClick={() => void cancel()} disabled={busy !== ""}>
            Cancel
          </button>
          {reading ? (
            <button type="button" className="btn btn-main whitespace-nowrap" onClick={() => void save()} disabled={!canSave || busy !== ""}>
              {busy === "save" ? "Saving…" : "Save example"}
            </button>
          ) : (
            <button type="button" className="btn btn-main whitespace-nowrap" onClick={() => void read()} disabled={!file || !polarity || busy !== ""}>
              {busy === "read" ? "Edge is reading it…" : "Read chart"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
