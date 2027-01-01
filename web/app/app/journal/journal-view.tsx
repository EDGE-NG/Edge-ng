"use client";

import { messages } from "@/lib/messages";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppFrame from "../../_components/app-frame";
import { IconBook, IconCheck, IconChevronRight, IconRetry, IconX } from "../../_components/icons";
import { toast } from "../../_components/toaster";
import MonthReview from "./month-review";
import { OutcomeBadge, TradeOutcome } from "../../_components/trade-outcome";
import { handleSessionExpired } from "@/lib/client-auth";
import type { TradeView } from "@/lib/outcome";
import { mostBrokenRule } from "@/lib/journal-stats";

interface OverrideInfo {
  id: string;
  rulesOverridden: Array<{ itemKey: string; text: string }>;
  reasonCode: string | null;
  reasonText: string | null;
}

interface RuleCheckDetail {
  rule: {
    item_key: string;
    text: string;
    category?: string;
    hard_gate?: boolean;
    required_timeframe?: string | null;
  };
  mode: string;
  status: "pass" | "fail" | "inconclusive" | "not_checked";
  check?: {
    observed?: string;
    reasoning?: string;
    missing?: string | null;
  };
}

interface JournalEntry {
  id: string;
  journalId: string | null;
  instrument: string;
  side: "buy" | "sell";
  entryPrice: number;
  stopPrice: number | null;
  targetPrice: number | null;
  riskPct: number | null;
  riskReward: number | null;
  result: "approved" | "denied" | "needs_evidence";
  hardGateStatus: string;
  resolution: string | null;
  decidedAt: string;
  resolvedAt: string | null;
  reasons: {
    ticket?: string[];
    cannotCheck?: string | null;
    failing?: Array<{ itemKey: string; text: string; reason?: string }>;
    missing?: Array<{ itemKey: string; text: string; reason?: string }>;
    softFails?: Array<{ itemKey: string; text: string; reason?: string }>;
  };
  snapshot: {
    timeframe?: string;
    rules?: RuleCheckDetail[];
    ticket?: {
      side?: string;
      entry?: number;
      stop?: number | null;
      target?: number | null;
    };
  };
  override: OverrideInfo | null;
  userNotes: string;
  lessons: string;
  executionQuality: string | null;
  /** Task D5: the placed trade Edge watches, and how it ended. */
  trade: TradeView | null;
}

/**
 * One CSV cell, quoted. Excel and Sheets run a cell that starts with =, +, -, @,
 * a tab or a carriage return as a formula even inside quotes, so such text gets a
 * leading ' (plain numbers like -1.5 are left alone).
 */
function csvCell(v: unknown): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** YYYY-MM-DD in the trader's own time zone, the same day the journal list shows. */
function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function JournalView() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "followed" | "broke" | "needs_outcome">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notesState, setNotesState] = useState<Record<string, { notes: string; lessons: string; saving: boolean; saved: boolean }>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<"all_time" | "today" | "this_week" | "last_7_days" | "this_month" | "last_3_months" | "custom">("all_time");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const dateDropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<"csv" | "pdf">("csv");
  const [includeSnapshots, setIncludeSnapshots] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const exportDialogRef = useRef<HTMLDivElement>(null);

  // Close date dropdown on Escape
  useEffect(() => {
    if (!dateDropdownOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDateDropdownOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dateDropdownOpen]);

  // Move focus into the date dropdown when it opens
  useEffect(() => {
    if (!dateDropdownOpen || !menuRef.current) return;
    const firstButton = menuRef.current.querySelector("button");
    firstButton?.focus();
  }, [dateDropdownOpen]);

  // Close date dropdown when clicking outside
  useEffect(() => {
    if (!dateDropdownOpen) return;
    const onClick = (e: MouseEvent) => {
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(e.target as Node)) {
        setDateDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [dateDropdownOpen]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/journal");
        if (res.status === 401) {
          handleSessionExpired();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (alive) {
            setEntries(data.entries || []);
            const map: Record<string, { notes: string; lessons: string; saving: boolean; saved: boolean }> = {};
            for (const e of data.entries || []) {
              map[e.id] = { notes: e.userNotes || "", lessons: e.lessons || "", saving: false, saved: false };
            }
            setNotesState(map);
            // An alert links to /app/journal?trade=<decision id>: open that trade.
            const linked = new URLSearchParams(window.location.search).get("trade");
            const target = (data.entries as JournalEntry[] | undefined)?.find((e) => e.id === linked);
            if (target) {
              setExpandedId(target.id);
              requestAnimationFrame(() => document.getElementById(`entry-${target.id}`)?.scrollIntoView({ block: "start" }));
            } else if (data.entries?.length > 0) {
              setExpandedId(data.entries[0].id);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load journal entries", err);
        toast.error("We could not load your journal. Check your connection and try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function saveNotes(decisionId: string) {
    const curr = notesState[decisionId];
    if (!curr) return;
    setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saving: true, saved: false } }));
    try {
      const res = await fetch(`/api/journal/${decisionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userNotes: curr.notes, lessons: curr.lessons }),
      });
      if (res.status === 401) {
        handleSessionExpired();
        setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saving: false } }));
        return;
      }
      if (res.ok) {
        toast.success("Journal notes saved.");
        setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saving: false, saved: true } }));
        setTimeout(() => {
          setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saved: false } }));
        }, 2500);
      } else {
        const d = await res.json().catch(() => ({}));
        if (d.error === "Not authenticated") {
          handleSessionExpired();
          setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saving: false } }));
          return;
        }
        toast.error(d.error || messages.saveRejected);
        setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saving: false } }));
      }
    } catch {
      toast.error(messages.saveFailed);
      setNotesState((prev) => ({ ...prev, [decisionId]: { ...prev[decisionId], saving: false } }));
    }
  }

  const broke = (e: JournalEntry) => Boolean(e.override) || e.resolution === "overridden";

  const inDateRange = (e: JournalEntry): boolean => {
    if (dateRange === "all_time") return true;
    const decided = new Date(e.decidedAt);
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    switch (dateRange) {
      case "today":
        return decided >= todayStart && decided <= now;
      case "this_week": {
        const weekStart = new Date(todayStart);
        weekStart.setDate(todayStart.getDate() - todayStart.getDay());
        return decided >= weekStart && decided <= now;
      }
      case "last_7_days": {
        const sevenDaysAgo = new Date(todayStart);
        sevenDaysAgo.setDate(todayStart.getDate() - 7);
        return decided >= sevenDaysAgo && decided <= now;
      }
      case "this_month": {
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        return decided >= monthStart && decided <= now;
      }
      case "last_3_months": {
        const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
        return decided >= threeMonthsAgo && decided <= now;
      }
      case "custom": {
        if (!customFrom && !customTo) return true;
        const fy = customFrom ? Number(customFrom.split("-")[0]) : null;
        const fm = customFrom ? Number(customFrom.split("-")[1]) : null;
        const fd = customFrom ? Number(customFrom.split("-")[2]) : null;
        const ty = customTo ? Number(customTo.split("-")[0]) : null;
        const tm = customTo ? Number(customTo.split("-")[1]) : null;
        const td = customTo ? Number(customTo.split("-")[2]) : null;
        let from: Date | null = null;
        let to: Date | null = null;
        if (fy && fm && fd) from = new Date(fy, fm - 1, fd);
        if (ty && tm && td) to = new Date(ty, tm - 1, td);
        if (from && to && from > to) [from, to] = [to, from];
        if (from && to) {
          to.setHours(23, 59, 59, 999);
          return decided >= from && decided <= to;
        }
        if (from) return decided >= from;
        if (to) {
          to.setHours(23, 59, 59, 999);
          return decided <= to;
        }
        return true;
      }
      default:
        return true;
    }
  };

  const matchesSearch = (e: JournalEntry): boolean => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      e.instrument.toLowerCase().includes(q) ||
      e.side.toLowerCase().includes(q) ||
      e.result.toLowerCase().includes(q) ||
      (e.trade?.state ?? "").toLowerCase().includes(q)
    );
  };

  const inView = entries.filter((e) => matchesSearch(e) && inDateRange(e));
  // entries come newest first, so a tie goes to the rule overridden most recently
  const mostBroken = mostBrokenRule(inView.filter(broke).map((e) => e.override?.rulesOverridden));

  const filtered = inView.filter((e) => {
    if (filter === "followed") return !broke(e);
    if (filter === "broke") return broke(e);
    if (filter === "needs_outcome") return e.resolution === "placed" && e.trade?.state !== "closed";
    return true;
  });

  // Close export dialog on Escape
  useEffect(() => {
    if (!exportOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [exportOpen]);

  // Move focus into the export dialog when it opens
  useEffect(() => {
    if (!exportOpen || !exportDialogRef.current) return;
    const firstButton = exportDialogRef.current.querySelector("button");
    firstButton?.focus();
  }, [exportOpen]);

  const activeFilters =
    searchQuery.trim() || dateRange !== "all_time" || customFrom || customTo || filter !== "all";

  const dateRangeLabels: Record<string, string> = {
    all_time: "All time",
    today: "Today",
    this_week: "This week",
    last_7_days: "Last 7 days",
    this_month: "This month",
    last_3_months: "Last 3 months",
    custom: "Custom range",
  };

  const tabLabel = { all: "", followed: "Followed plan", broke: "Broke a rule", needs_outcome: "Needs outcome" }[filter];
  const scope = [tabLabel, dateRangeLabels[dateRange]].filter(Boolean).join(", ");

  async function handleExport() {
    if (exportFormat !== "csv") {
      toast.error("PDF export is not yet implemented. CSV is available.");
      return;
    }
    setExportBusy(true);
    try {
      const headers = [
        "Date",
        "Instrument",
        "Side",
        "Entry Price",
        "Stop Loss",
        "Take Profit",
        "Risk %",
        "Risk:Reward",
        "Result",
        "Resolution",
        "Outcome",
      ];
      const rows = filtered.map((e) => {
        const date = localDate(new Date(e.decidedAt));
        const outcome = e.trade?.result ?? "";
        const resolutionLabel = (r: string | null) => {
          switch (r) {
            case "accepted_denial": return "Accepted the denial";
            case "overridden": return "Overrode denial";
            case "placed": return "Placed";
            case "cancelled": return "Cancelled";
            case "expired": return "Expired";
            default: return r ?? "";
          }
        };
        const resultLabel = (r: string) => {
          switch (r) {
            case "approved": return "Approved";
            case "denied": return "Denied";
            case "needs_evidence": return "Needs evidence";
            default: return r;
          }
        };
        return [
          date,
          e.instrument,
          e.side,
          e.entryPrice ?? "",
          e.stopPrice ?? "",
          e.targetPrice ?? "",
          e.riskPct ?? "",
          e.riskReward ?? "",
          resultLabel(e.result),
          resolutionLabel(e.resolution),
          outcome,
        ];
      });
      const csv = [headers, ...rows]
        .map((r) => r.map(csvCell).join(","))
        .join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `edge-journal-${localDate(new Date())}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      // some browsers start the download after click() returns, so revoke a moment later
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Journal exported to CSV.");
      setExportOpen(false);
    } catch {
      toast.error("Failed to export journal. Please try again.");
    } finally {
      setExportBusy(false);
    }
  }

  return (
    <AppFrame active="journal" title="Journal">
      <div className="mx-auto w-full max-w-[960px] px-4 py-8 sm:px-6">
        {/* Title row: title on the left, Export on the right */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-medium tracking-tight text-ink sm:text-2xl">Discipline Journal</h2>
            <p className="mt-1 text-sm text-muted">
              Every gated decision, rule snapshot, and override recorded without judgment.
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              disabled={filtered.length === 0}
              title={filtered.length === 0 ? "No entries to export" : undefined}
              className="btn btn-main btn-sm"
            >
              Export
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-panel p-5 sm:p-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">Followed your plan</div>
            <div className="mt-1 text-3xl font-light tracking-tight text-ink">
              {inView.length > 0 ? Math.round((inView.filter((e) => !broke(e)).length / inView.length) * 100) : 0}%
            </div>
            <div className="mt-1 text-xs text-muted">
              {inView.filter((e) => !broke(e)).length} of {inView.length} decisions
            </div>
          </div>
          <div className="rounded-xl border border-line bg-panel p-5 sm:p-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">Broke a rule</div>
            <div className="mt-1 text-3xl font-light tracking-tight text-fail">
              {inView.filter(broke).length}
            </div>
            <div className="mt-1 line-clamp-2 text-xs text-muted" title={mostBroken?.text}>
              {mostBroken ? (
                <>
                  Most often: <span className="text-ink">{mostBroken.text}</span> ({mostBroken.count}{" "}
                  {mostBroken.count === 1 ? "time" : "times"})
                </>
              ) : (
                "Overridden decisions"
              )}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-panel p-5 sm:p-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">Waiting for an outcome</div>
            <div className="mt-1 text-3xl font-light tracking-tight text-maybe">
              {inView.filter((e) => e.resolution === "placed" && e.trade?.state !== "closed").length}
            </div>
            <div className="mt-1 text-xs text-muted">Add the result to finish the entry</div>
          </div>
        </div>

        {/* Filters on the left; search and dates on the right. One line from lg up:
            with the sidebar open, a tablet is too narrow for both and the chips get squeezed. */}
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Filter Pills */}
            <div className="flex w-fit max-w-full flex-wrap gap-1.5 rounded-lg border border-line bg-surface/60 p-1">
              {(
                [
                  { id: "all", label: "All", count: inView.length },
                  { id: "followed", label: "Followed plan", count: inView.filter((e) => !broke(e)).length },
                  { id: "broke", label: "Broke a rule", count: inView.filter(broke).length },
                  { id: "needs_outcome", label: "Needs outcome", count: inView.filter((e) => e.resolution === "placed" && e.trade?.state !== "closed").length },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as "all" | "followed" | "broke" | "needs_outcome")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    filter === tab.id
                      ? "bg-panel text-ink shadow-sm ring-1 ring-line"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {tab.label} {tab.count > 0 ? <span className="ml-1">{tab.count}</span> : null}
                </button>
              ))}
            </div>

            {/* Search + Date range */}
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-64">
                <label htmlFor="journal-search" className="sr-only">Search trades</label>
                <input
                  id="journal-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search trades"
                  className="w-full pl-3 pr-3 py-1.5 rounded-lg border border-input-line bg-surface/50 text-xs text-ink placeholder:text-placeholder focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div className="relative" ref={dateDropdownRef}>
                <button
                  id="date-range-label"
                  type="button"
                  onClick={() => setDateDropdownOpen(!dateDropdownOpen)}
                  aria-haspopup="dialog"
                  aria-expanded={dateDropdownOpen}
                  aria-label="Date range"
                  className={`flex items-center gap-2 rounded-lg border border-line bg-surface/50 px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent ${dateDropdownOpen ? "border-accent" : ""}`}
                >
                  {dateRangeLabels[dateRange]}
                  <IconChevronRight className={`h-4 w-4 text-muted ml-auto ${dateDropdownOpen ? "rotate-90" : ""}`} />
                </button>
                {dateDropdownOpen && (
                  <div
                    ref={menuRef}
                    role="dialog"
                    aria-labelledby="date-range-label"
                    className="absolute right-0 mt-2 w-56 rounded-lg border border-line bg-panel shadow-lg z-10"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("all_time");
                        setDateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "all_time" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      All time
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("today");
                        setDateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "today" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("this_week");
                        setDateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "this_week" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      This week
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("last_7_days");
                        setDateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "last_7_days" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      Last 7 days
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("this_month");
                        setDateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "this_month" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      This month
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("last_3_months");
                        setDateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "last_3_months" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      Last 3 months
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateRange("custom");
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition hover:bg-surface/30 ${dateRange === "custom" ? "bg-accent/10 text-accent" : "text-muted"}`}>
                      Custom range
                    </button>
                    {dateRange === "custom" && (
                      <div className="p-3 space-y-3 border-t border-line">
                        <div className="flex gap-3">
                          <label htmlFor="custom-from" className="sr-only">From date</label>
                          <input
                            id="custom-from"
                            type="date"
                            value={customFrom}
                            onChange={(e) => setCustomFrom(e.target.value)}
                            className="flex-1 pl-3 py-1.5 rounded-lg border border-input-line bg-surface/50 text-xs text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                          <label htmlFor="custom-to" className="sr-only">To date</label>
                          <input
                            id="custom-to"
                            type="date"
                            value={customTo}
                            onChange={(e) => setCustomTo(e.target.value)}
                            className="flex-1 pl-3 py-1.5 rounded-lg border border-input-line bg-surface/50 text-xs text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
        </div>

        <MonthReview />

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface/30 py-16">
            <span className="text-sm text-muted">Loading your journal entries...</span>
          </div>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && entries.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface/30 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-track text-muted">
              <IconBook className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-medium text-ink">No journal entries yet</h3>
            <p className="mt-1 max-w-md text-sm text-muted">
              When you evaluate trade setups in the workspace, Edge logs each decision, snapshot, and override reason
              here so you can review your discipline over time.
            </p>
            <div className="mt-6">
              <Link href="/app/workspace" className="btn btn-main btn-sm">
                Open Trade Workspace
              </Link>
            </div>
          </div>
        )}
        {!loading && filtered.length === 0 && entries.length > 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface/30 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-track text-muted">
              <IconBook className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-medium text-ink">No trades match</h3>
            <p className="mt-1 max-w-md text-sm text-muted">
              {searchQuery.trim()
                ? `Nothing for “${searchQuery}” in ${scope}.`
                : `Nothing in ${scope}.`}
            </p>
            {activeFilters && (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setDateRange("all_time");
                    setCustomFrom("");
                    setCustomTo("");
                    setFilter("all");
                  }}
                  className="btn btn-sm text-xs"
                >
                  Clear filters
                </button>
              </div>
            )}
            {!activeFilters && (
              <div className="mt-6">
                <Link href="/app/workspace" className="btn btn-main btn-sm">
                  Open Trade Workspace
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Entries list */}
        {!loading && filtered.length > 0 && (
          <div className="space-y-4">
            {filtered.map((entry) => {
              const isExpanded = expandedId === entry.id;
              const dateStr = new Date(entry.decidedAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                timeZoneName: "short",
              });

              const isOverridden = entry.resolution === "overridden" || Boolean(entry.override);
              const isApproved = entry.result === "approved";
              const isDenied = entry.result === "denied";

              const rulesList = entry.snapshot?.rules || [];

              return (
                <div
                  key={entry.id}
                  id={`entry-${entry.id}`}
                  className={`card overflow-hidden transition ${
                    isExpanded ? "ring-1 ring-line" : "hover:border-line/80"
                  }`}
                >
                  {/* Card Summary Header */}
                  <div
                    className="flex cursor-pointer flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Side Tag */}
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${
                          entry.side === "buy" ? "bg-pass-bg text-pass" : "bg-err-bg text-fail"
                        }`}
                      >
                        {entry.side}
                      </span>

                      {/* Instrument */}
                      <span className="text-base font-medium text-ink">{entry.instrument}</span>

                      {/* Timeframe */}
                      {entry.snapshot?.timeframe && (
                        <span className="rounded bg-track px-1.5 py-0.5 text-xs text-muted">
                          {entry.snapshot.timeframe}
                        </span>
                      )}

                      {/* Date */}
                      <span className="text-xs text-muted sm:ml-2">{dateStr}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Gate Result Badge (icon + text, WCAG 2.2 AA compliant) */}
                      {isApproved && (
                        <span className="flex items-center gap-1.5 rounded-full bg-pass-bg px-2.5 py-1 text-xs font-medium text-pass">
                          <IconCheck className="h-3.5 w-3.5" />
                          Passes your checklist
                        </span>
                      )}
                      {isDenied && (
                        <span className="flex items-center gap-1.5 rounded-full bg-err-bg px-2.5 py-1 text-xs font-medium text-fail">
                          <IconX className="h-3.5 w-3.5" />
                          Fails your checklist
                        </span>
                      )}
                      {entry.result === "needs_evidence" && (
                        <span className="flex items-center gap-1.5 rounded-full bg-warn-bg px-2.5 py-1 text-xs font-medium text-maybe">
                          <IconRetry className="h-3.5 w-3.5" />
                          Needs evidence
                        </span>
                      )}

                      {/* Override Resolution Pill */}
                      {isOverridden && (
                        <span className="rounded-full bg-warn-bg px-2 py-0.5 text-xs font-medium text-maybe">
                          Overridden
                        </span>
                      )}
                      {entry.resolution === "accepted_denial" && (
                        <span className="rounded-full bg-track px-2 py-0.5 text-xs font-medium text-muted">
                          Denial accepted
                        </span>
                      )}
                      {entry.resolution === "placed" && (
                        <span className="rounded-full bg-pass-bg px-2 py-0.5 text-xs font-medium text-pass">
                          Placed
                        </span>
                      )}
                      {/* Outcome column: only for placed trades */}
                      {entry.resolution === "placed" && (
                        <div>
                          {entry.trade?.state === "hit" && (
                            <span className="flex items-center gap-1.5 rounded-full bg-warn-bg px-2.5 py-1 text-xs font-medium text-maybe">
                              <IconRetry className="h-3.5 w-3.5" />
                              Confirm outcome
                            </span>
                          )}
                          {entry.trade?.state === "closed" && <OutcomeBadge trade={entry.trade} />}
                        </div>
                      )}

                      <span className="ml-1 text-xs text-muted">
                        {isExpanded ? "Collapse ▲" : "Details ▼"}
                      </span>
                    </div>
                  </div>

                  {/* Expanded Body */}
                  {isExpanded && (
                    <div className="border-t border-line bg-surface/40 p-5 sm:p-6">
                      {/* Trade parameters grid */}
                      <div className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-line bg-panel p-4 sm:grid-cols-4">
                        <div>
                          <div className="text-[11px] font-medium uppercase tracking-wider text-muted">Entry Price</div>
                          <div className="mt-0.5 font-mono text-sm text-ink">
                            {entry.entryPrice.toLocaleString(undefined, { maximumFractionDigits: 5 })}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-medium uppercase tracking-wider text-muted">Stop Loss</div>
                          <div className="mt-0.5 font-mono text-sm text-ink">
                            {entry.stopPrice != null
                              ? entry.stopPrice.toLocaleString(undefined, { maximumFractionDigits: 5 })
                              : "None"}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-medium uppercase tracking-wider text-muted">Take Profit</div>
                          <div className="mt-0.5 font-mono text-sm text-ink">
                            {entry.targetPrice != null
                              ? entry.targetPrice.toLocaleString(undefined, { maximumFractionDigits: 5 })
                              : "None"}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-medium uppercase tracking-wider text-muted">Risk / Reward</div>
                          <div className="mt-0.5 font-mono text-sm text-ink">
                            {entry.riskReward ? `1 : ${entry.riskReward.toFixed(2)}` : "—"}
                          </div>
                        </div>
                      </div>

                      {/* Override details if present */}
                      {isOverridden && (
                        <div className="mb-6 rounded-lg border border-maybe/30 bg-warn-bg/40 p-4">
                          <div className="flex items-center gap-2 text-sm font-semibold text-maybe">
                            <IconRetry className="h-4 w-4" />
                            Overridden Trade (PR-OV-1)
                          </div>
                          <p className="mt-1 text-xs text-ink/80">
                            The trader bypassed the checklist check and chose to place this trade.
                          </p>
                          {entry.override?.reasonText && (
                            <div className="mt-2 text-xs text-ink">
                              <span className="font-medium text-muted">Trader&apos;s reason: </span>
                              <span className="italic">“{entry.override.reasonText}”</span>
                            </div>
                          )}
                          {entry.override?.rulesOverridden && entry.override.rulesOverridden.length > 0 && (
                            <div className="mt-2">
                              <div className="text-[11px] font-medium text-muted uppercase">Rules Bypassed:</div>
                              <ul className="mt-1 space-y-1">
                                {entry.override.rulesOverridden.map((r, i) => (
                                  <li key={i} className="flex items-center gap-1.5 text-xs text-fail">
                                    <IconX className="h-3 w-3 shrink-0" />
                                    <span>{r.text}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Rules evaluated */}
                      {rulesList.length > 0 && (
                        <div className="mb-6">
                          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                            Checklist Rules Snapshot ({rulesList.length})
                          </h4>
                          <div className="space-y-2">
                            {rulesList.map((st, idx) => {
                              const isRulePass = st.status === "pass";
                              const isRuleFail = st.status === "fail";
                              const isRuleInc = st.status === "inconclusive";

                              return (
                                <div
                                  key={idx}
                                  className="flex flex-col gap-1.5 rounded border border-line bg-panel p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="flex items-start gap-2.5">
                                    <span className="mt-0.5 shrink-0">
                                      {isRulePass && <IconCheck className="h-4 w-4 text-pass" />}
                                      {isRuleFail && <IconX className="h-4 w-4 text-fail" />}
                                      {isRuleInc && <IconRetry className="h-4 w-4 text-maybe" />}
                                      {!isRulePass && !isRuleFail && !isRuleInc && (
                                        <span className="h-2 w-2 rounded-full bg-muted" />
                                      )}
                                    </span>
                                    <div>
                                      <div className="font-medium text-ink">
                                        {st.rule.text}
                                      </div>
                                      {st.check?.reasoning && (
                                        <div className="mt-0.5 text-[11px] text-muted">
                                          {st.check.reasoning}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div className="shrink-0 text-right">
                                    <span
                                      className={`inline-flex items-center gap-1 font-medium ${
                                        isRulePass ? "text-pass" : isRuleFail ? "text-fail" : "text-maybe"
                                      }`}
                                    >
                                      {isRulePass ? "Pass" : isRuleFail ? "Fail" : "Inconclusive"}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Task D5: confirm, close or see the outcome of a placed trade */}
                      {entry.resolution === "placed" && (
                        <div className="mb-6">
                          <TradeOutcome
                            decisionId={entry.id}
                            trade={entry.trade}
                            onChange={(t) => setEntries((prev) => prev.map((x) => (x.id === entry.id ? { ...x, trade: t } : x)))}
                          />
                        </div>
                      )}

                      {/* Execution Quality & Trader Reflections */}
                      <div className="rounded-lg border border-line bg-panel p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                          Trader Reflection & Notes (PR-OV-3)
                        </h4>
                        <p className="mt-0.5 text-xs text-muted">
                          Execution discipline is scored separately from financial profit or loss.
                        </p>

                        <div className="mt-3 space-y-3">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink">
                              Session Notes
                            </label>
                            <textarea
                              rows={2}
                              value={notesState[entry.id]?.notes ?? ""}
                              onChange={(e) =>
                                setNotesState((prev) => ({
                                  ...prev,
                                  [entry.id]: { ...prev[entry.id], notes: e.target.value },
                                }))
                              }
                              placeholder="Write observations about market context, emotions, or setup quality..."
                              className="w-full rounded-md border border-input-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-placeholder focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink">
                              Lessons Learned
                            </label>
                            <input
                              type="text"
                              value={notesState[entry.id]?.lessons ?? ""}
                              onChange={(e) =>
                                setNotesState((prev) => ({
                                  ...prev,
                                  [entry.id]: { ...prev[entry.id], lessons: e.target.value },
                                }))
                              }
                              placeholder="What will you repeat or avoid next time?"
                              className="w-full rounded-md border border-input-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-placeholder focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                            />
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs text-pass">
                              {notesState[entry.id]?.saved && "✓ Reflection saved"}
                            </span>
                            <button
                              type="button"
                              onClick={() => saveNotes(entry.id)}
                              disabled={notesState[entry.id]?.saving}
                              className="btn btn-main btn-sm text-xs"
                            >
                              {notesState[entry.id]?.saving ? "Saving..." : "Save Reflection"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {exportOpen && (
        <div
          ref={exportDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center" onClick={(e) => {
            if (e.target === e.currentTarget) setExportOpen(false);
          }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md mx-4 p-2">
            <div className="rounded-xl border border-line bg-panel p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h2 id="export-dialog-title" className="text-base font-semibold text-ink">Export your journal</h2>
                <button
                  type="button"
                  onClick={() => setExportOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition hover:bg-surface/50 hover:text-ink"
                  aria-label="Close"
                >
                  <IconX className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm text-muted mb-6">
                Download your journal entries as a CSV file.
              </p>

              {/* Format */}
              <div className="mb-4">
                <label className="block text-xs font-medium text-muted mb-2">Format</label>
                <div role="radiogroup" aria-label="Export format" className="flex gap-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={exportFormat === "csv"}
                    onClick={() => setExportFormat("csv")}
                    className={`flex-1 py-2.5 rounded-lg border border-line text-xs font-medium transition ${
                      exportFormat === "csv"
                        ? "bg-accent text-on-accent"
                        : "bg-surface/50 text-muted hover:border-accent/60"
                    }`}
                  >
                    CSV file
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={exportFormat === "pdf"}
                    disabled
                    className="flex-1 py-2.5 rounded-lg border border-line bg-surface/50 text-xs font-medium text-muted opacity-50 cursor-not-allowed"
                  >
                    PDF report
                    <span className="ml-1 text-[10px]">Coming soon</span>
                  </button>
                </div>
              </div>

              {/* Range */}
              <div className="mb-4">
                <label className="block text-xs font-medium text-muted mb-2">Range</label>
                <button
                  type="button"
                  disabled
                  className="w-full flex items-center justify-between rounded-lg border border-line bg-surface/50 text-xs font-medium text-muted opacity-50 cursor-not-allowed px-3 py-2"
                >
                  <span>Current view: {filtered.length} decisions</span>
                  <span className="text-[10px]">Coming soon</span>
                </button>
              </div>

              {/* Include chart snapshots */}
              <div className="mb-6">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-muted opacity-50 cursor-not-allowed">
                    <input
                      type="checkbox"
                      disabled
                      checked={includeSnapshots}
                      className="rounded border border-line text-accent focus:ring-accent"
                    />
                    <span>Include chart snapshots</span>
                  </label>
                  <span className="text-[10px] text-muted/60">Coming soon</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setExportOpen(false)}
                  className="flex-1 py-2.5 rounded-lg border border-line bg-surface/50 text-xs font-medium text-muted hover:bg-surface/70 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleExport()}
                  disabled={exportBusy}
                  className="flex-1 py-2.5 rounded-lg bg-accent text-on-accent text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-accent-hover transition"
                >
                  {exportBusy ? "Exporting…" : "Export"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppFrame>
  );
}

