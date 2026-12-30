"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import AppFrame from "../../../_components/app-frame";
import ChartView, { type Candle, type IndicatorSeries } from "../chart";
import { isScenarioId, scenarioGroups, scenarios, type ScenarioId } from "./scenarios";
import "./order-preview.css";

const instrument = "EUR/USD";
const demoAccount = "TradeLocker Demo · ••2841";
const fillPrice = "1.08462";
const timeframes = ["1H", "4H", "D"] as const;
type Timeframe = typeof timeframes[number];
type Side = "buy" | "sell";
type Detail = "checklist" | "connection" | "edit" | "journal" | "denied" | "evidence";

const detailTitles: Record<Detail, string> = {
  checklist: "London pullbacks",
  connection: "Demo connection",
  edit: "Edit demo order size",
  journal: "Demo Journal entry",
  denied: "Checklist result",
  evidence: "Missing evidence",
};

const candleCloses = [
  1.08165, 1.08141, 1.08148, 1.08159, 1.08225, 1.08198, 1.08222,
  1.08208, 1.08246, 1.08266, 1.08232, 1.08280, 1.08275, 1.08296,
  1.08321, 1.08292, 1.08324, 1.08371, 1.08355, 1.08343, 1.08368,
  1.08382, 1.08388, 1.08409, 1.08395, 1.08402, 1.08446, 1.08462,
];
const intervals = { "1H": 3_600, "4H": 14_400, D: 86_400 };
const demoCandles = Object.fromEntries(timeframes.map((frame) => [
  frame,
  candleCloses.map((close, i): Candle => {
    const open = candleCloses[i - 1] ?? 1.08153;
    return {
      time: Date.UTC(2026, 10, 16) / 1000 + i * intervals[frame],
      open,
      close,
      high: Math.max(open, close) + 0.00011,
      low: Math.min(open, close) - 0.00012,
    };
  }),
])) as Record<Timeframe, Candle[]>;
const average: IndicatorSeries[] = [{
  label: "EMA 20",
  spec: { kind: "ema", period: 20 },
  values: candleCloses.reduce<number[]>((values, close, i) => {
    const previous = values[i - 1] ?? close;
    values.push(previous + (close - previous) * (2 / 21));
    return values;
  }, []),
}];

function OrderField({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-xs leading-[17px] text-muted">{label}</dt>
      <dd className="mt-[3px] text-sm font-semibold leading-[19px]">{children}</dd>
    </div>
  );
}

export default function OrderPreview() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("approved");
  const [side, setSide] = useState<Side>("buy");
  const [timeframe, setTimeframe] = useState<Timeframe>("4H");
  const [size, setSize] = useState("0.10");
  const [detail, setDetail] = useState<Detail>("checklist");
  const dialog = useRef<HTMLDialogElement>(null);
  const submission = useRef<number | undefined>(undefined);
  const scenario = scenarios[scenarioId];
  const canEditDetails = scenario.button === "primary" || scenarioId === "expired";

  useEffect(() => () => window.clearTimeout(submission.current), []);

  function selectScenario(id: ScenarioId) {
    window.clearTimeout(submission.current);
    setSide("buy");
    setTimeframe("4H");
    setSize("0.10");
    setScenarioId(id);
  }

  function openDetail(next: Detail) {
    setDetail(next);
    dialog.current?.showModal();
  }

  function runCheck() {
    setScenarioId("approved");
  }

  function handleTicketAction() {
    switch (scenarioId) {
      case "approved":
      case "override":
        setScenarioId("sending");
        submission.current = window.setTimeout(() => setScenarioId("sent"), 800);
        break;
      case "sent": setScenarioId("filled"); break;
      case "unconfirmed":
      case "duplicate": setScenarioId("sent"); break;
      case "filled": openDetail("journal"); break;
      case "connection": openDetail("connection"); break;
      case "margin":
      case "rejected": openDetail("edit"); break;
      case "market": setScenarioId("expired"); break;
      case "expired": runCheck(); break;
      case "denied": openDetail("denied"); break;
      case "evidence": openDetail("evidence"); break;
    }
  }

  function saveSize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = Number(new FormData(event.currentTarget).get("lots"));
    if (!Number.isFinite(next) || next < 0.01 || next > 10) return;
    setSize(next.toFixed(2));
    setScenarioId("expired");
    dialog.current?.close();
  }

  return (
    <AppFrame active="workspace" title="Trade workspace">
      <div className="workspace-order-preview mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link className="order-preview-back text-sm text-muted" href="/app/workspace">
              ← Back to workspace
            </Link>
            <h2 className="mt-3 text-[28px] font-semibold leading-[34px] tracking-tight">Workspace order preview</h2>
            <p className="mt-1 text-sm text-muted">Sample data. Order actions run in this preview.</p>
          </div>
          <div className="flex w-full flex-col items-start gap-1 sm:w-auto">
            <label className="text-xs font-medium" htmlFor="order-preview-scenario">Preview state</label>
            <select
              id="order-preview-scenario"
              className="order-preview-select max-w-full sm:w-[245px]"
              value={scenarioId}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (isScenarioId(value)) selectScenario(value);
              }}
            >
              {scenarioGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.ids.map((id) => <option key={id} value={id}>{scenarios[id].label}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.46fr)_minmax(0,1fr)]">
          <section className="order-preview-card grid min-w-0 grid-cols-1 gap-4 lg:col-start-2 lg:row-start-1" aria-labelledby="order-preview-ticket">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="order-preview-ticket" className="text-lg font-semibold leading-6">Order ticket</h3>
              <span className="order-preview-badge">Demo account</span>
            </div>
            <dl className="order-preview-details grid grid-cols-3 gap-x-2 gap-y-2.5">
              <OrderField label="Account" className="col-span-3">{scenarioId === "unavailable" ? "Unavailable" : demoAccount}</OrderField>
              <OrderField label="Instrument">{instrument}</OrderField>
              <OrderField label="Order">Market {side}</OrderField>
              <OrderField label="Size">{size} lots</OrderField>
            </dl>
            <div className="order-preview-notice" data-tone={scenario.tone} role="status" aria-atomic="true">
              <span className={`order-preview-icon order-preview-icon-${scenario.tone}`} aria-hidden="true" />
              <div>
                <h4 className="text-[15px] font-semibold leading-[21px]">{scenario.title}</h4>
                <p className="mt-1 text-[13px] leading-[19px] text-muted">{scenario.body}</p>
              </div>
            </div>
            {scenarioId === "filled" && (
              <dl className="order-preview-details grid grid-cols-2 gap-2">
                <OrderField label="Filled size">{size} lots</OrderField>
                <OrderField label="Average fill price">{fillPrice}</OrderField>
              </dl>
            )}
            {"meta" in scenario && <p className="text-xs leading-[18px] text-muted">{scenario.meta}</p>}
            <button
              type="button"
              className="order-preview-button"
              data-primary={scenario.button === "primary"}
              aria-disabled={scenario.button === "disabled" || undefined}
              onClick={scenario.button === "disabled" ? undefined : handleTicketAction}
            >
              {scenario.action}
            </button>
          </section>

          <section className="order-preview-card grid min-w-0 grid-cols-1 gap-4 lg:col-start-1 lg:row-start-1" aria-labelledby="order-preview-trade">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="order-preview-trade" className="text-base font-semibold">Trade details</h3>
              <button type="button" className="order-preview-checklist" onClick={() => openDetail("checklist")}>
                <span className="order-preview-icon order-preview-icon-checklist" aria-hidden="true" />
                London pullbacks · 6 rules
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-[1.3fr_1fr_1fr]">
              <div className="col-span-2 grid min-w-0 gap-1 xl:col-span-1">
                <label htmlFor="demo-instrument" className="text-xs font-medium">Instrument</label>
                <select id="demo-instrument" className="order-preview-select w-full">
                  <option>{instrument}</option>
                </select>
              </div>
              <fieldset className="min-w-0">
                <legend className="mb-1 text-xs font-medium">Direction</legend>
                <div className="order-preview-pills">
                  {(["buy", "sell"] as const).map((option) => (
                    <button type="button" key={option} aria-pressed={side === option} disabled={!canEditDetails}
                      onClick={() => {
                        if (option !== side) {
                          setSide(option);
                          setScenarioId("expired");
                        }
                      }}>
                      <span className={`order-preview-icon order-preview-icon-${option}`} aria-hidden="true" />
                      {option === "buy" ? "Buy" : "Sell"}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className="mb-1 text-xs font-medium">Timeframe</legend>
                <div className="order-preview-pills">
                  {timeframes.map((option) => (
                    <button type="button" key={option} aria-pressed={timeframe === option} disabled={!canEditDetails}
                      onClick={() => {
                        if (option !== timeframe) {
                          setTimeframe(option);
                          setScenarioId("expired");
                        }
                      }}>
                      {option}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-medium">Chart</h4>
              <div className="order-preview-chart" role="img" aria-label={`Sample ${instrument} candlestick chart, ${timeframe}`}>
                <div className="h-[216px]" aria-hidden="true">
                  <ChartView key={timeframe} candles={demoCandles[timeframe]} indicators={average} decimals={5} />
                </div>
                <div className="border-t border-line px-2.5 py-1.5" aria-hidden="true">
                  <span className="order-preview-chart-label">{instrument} · {timeframe}</span>
                </div>
              </div>
            </div>
            <button type="button" className="order-preview-button" disabled={!canEditDetails} onClick={runCheck}>
              Run a new check
            </button>
          </section>
        </div>

        <dialog className="order-preview-dialog" ref={dialog} aria-labelledby="order-preview-dialog-title">
          <h3 id="order-preview-dialog-title" className="text-lg font-semibold">{detailTitles[detail]}</h3>
          {detail === "edit" ? (
            <form className="mt-3 grid gap-3" onSubmit={saveSize}>
              <label className="text-sm" htmlFor="order-preview-lots">Size (lots)</label>
              <input key={size} id="order-preview-lots" name="lots" className="input" type="number" required min="0.01" max="10" step="0.01" defaultValue={size} />
              <button type="submit" className="order-preview-button">Save demo size</button>
            </form>
          ) : detail === "connection" ? (
            <div className="mt-3 grid gap-3">
              <p className="text-sm text-muted">Reconnect the sample account to return to the ticket and run a fresh check.</p>
              <button type="button" className="order-preview-button" onClick={() => {
                setScenarioId("expired");
                dialog.current?.close();
              }}>Reconnect demo account</button>
            </div>
          ) : detail === "journal" ? (
            <dl className="order-preview-details mt-3 grid grid-cols-2 gap-3">
              <OrderField label="Order">DEMO-0428</OrderField>
              <OrderField label="Instrument">{instrument}</OrderField>
              <OrderField label="Filled size">{size} lots</OrderField>
              <OrderField label="Average fill price">{fillPrice}</OrderField>
            </dl>
          ) : (
            <p className="mt-3 text-sm text-muted">{
              detail === "denied" ? "Hard rule failed: the stop loss is above the last swing low."
                : detail === "evidence" ? "Edge needs the account size to check the risk limit."
                  : "Sample checklist used for the demo EUR/USD order."
            }</p>
          )}
          <form method="dialog" className="mt-4">
            <button type="submit" className="order-preview-button w-full">Back to ticket</button>
          </form>
        </dialog>
      </div>
    </AppFrame>
  );
}
