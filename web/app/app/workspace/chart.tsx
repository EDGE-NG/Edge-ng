"use client";

/**
 * Edge's own chart (PRD 5.4 source A/B): TradingView's open-source
 * Lightweight Charts, drawn from market data Edge fetched itself, so Edge can
 * capture the exact view (image + symbol, timeframe, visible range, candles).
 */
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { chartColors, lineColor, type ChartColors } from "@/lib/chart-colors";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}
export interface IndicatorSeries {
  label: string;
  spec: { kind: "ema" | "sma" | "rsi"; period: number };
  values: Array<number | null>;
}
export interface ChartHandle {
  capture: () => { image: string; visibleFrom?: number; visibleTo?: number } | null;
}

function isLightTheme(): boolean {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light";
}

function layoutOptions(col: ChartColors) {
  return {
    layout: {
      background: { type: ColorType.Solid, color: col.background },
      textColor: col.text,
      panes: { separatorColor: col.separator },
    },
    grid: { vertLines: { color: col.grid }, horzLines: { color: col.grid } },
    rightPriceScale: { borderColor: col.border },
    timeScale: { borderColor: col.border },
  } as const;
}

function candleOptions(col: ChartColors) {
  return { upColor: col.up, downColor: col.down, wickUpColor: col.up, wickDownColor: col.down };
}

const ChartView = forwardRef<ChartHandle, { candles: Candle[]; indicators: IndicatorSeries[]; decimals: number }>(
  function ChartView({ candles, indicators, decimals }, ref) {
    const box = useRef<HTMLDivElement>(null);
    const chart = useRef<IChartApi | null>(null);
    const main = useRef<ISeriesApi<"Candlestick"> | null>(null);
    const lines = useRef<Map<string, ISeriesApi<"Line">>>(new Map());
    /** Colour slot each line was given, so a theme change keeps its colour. */
    const slots = useRef<Map<string, number>>(new Map());
    const fitted = useRef(false);

    useImperativeHandle(ref, () => ({
      capture() {
        if (!chart.current) return null;
        const canvas = chart.current.takeScreenshot();
        const range = chart.current.timeScale().getVisibleRange();
        return {
          image: canvas.toDataURL("image/png"),
          visibleFrom: range ? Number(range.from) : undefined,
          visibleTo: range ? Number(range.to) : undefined,
        };
      },
    }));

    // create once
    useEffect(() => {
      if (!box.current) return;
      const col = chartColors(isLightTheme());
      const base = layoutOptions(col);
      const c = createChart(box.current, {
        ...base,
        autoSize: true,
        layout: { ...base.layout, fontFamily: "Inter Tight, system-ui, sans-serif" },
        crosshair: { mode: CrosshairMode.Normal },
        timeScale: { ...base.timeScale, timeVisible: true, secondsVisible: false },
      });
      main.current = c.addSeries(CandlestickSeries, { ...candleOptions(col), borderVisible: false });
      chart.current = c;
      const linesMap = lines.current;
      const slotsMap = slots.current;

      // Recolour everything, including indicator lines already on the chart.
      function updateTheme() {
        const next = chartColors(isLightTheme());
        c.applyOptions(layoutOptions(next));
        main.current?.applyOptions(candleOptions(next));
        for (const [label, s] of linesMap) s.applyOptions({ color: lineColor(next, slotsMap.get(label) ?? 0) });
      }

      window.addEventListener("edge:theme-changed", updateTheme);

      return () => {
        window.removeEventListener("edge:theme-changed", updateTheme);
        c.remove();
        chart.current = null;
        main.current = null;
        linesMap.clear();
        slotsMap.clear();
        fitted.current = false;
      };
    }, []);

    // price format follows the instrument
    useEffect(() => {
      main.current?.applyOptions({
        priceFormat: { type: "price", precision: decimals, minMove: 1 / 10 ** decimals },
      });
    }, [decimals]);

    // data + indicators
    useEffect(() => {
      const c = chart.current;
      if (!c || !main.current) return;
      main.current.setData(
        candles.map((k) => ({ time: k.time as UTCTimestamp, open: k.open, high: k.high, low: k.low, close: k.close }))
      );
      const wanted = new Set(indicators.map((i) => i.label));
      for (const [label, s] of lines.current) {
        if (!wanted.has(label)) {
          c.removeSeries(s);
          lines.current.delete(label);
          slots.current.delete(label);
        }
      }
      indicators.forEach((ind, idx) => {
        let s = lines.current.get(ind.label);
        if (!s) {
          const isRsi = ind.spec.kind === "rsi";
          s = c.addSeries(
            LineSeries,
            {
              color: lineColor(chartColors(isLightTheme()), idx),
              lineWidth: 2,
              title: ind.label,
              priceLineVisible: false,
              lastValueVisible: true,
            },
            isRsi ? 1 : 0 // RSI in its own pane below the price
          );
          lines.current.set(ind.label, s);
          slots.current.set(ind.label, idx);
        }
        s.setData(
          candles.flatMap((k, i) =>
            ind.values[i] == null ? [] : [{ time: k.time as UTCTimestamp, value: ind.values[i] as number }]
          )
        );
      });
      if (!fitted.current && candles.length) {
        c.timeScale().setVisibleLogicalRange({ from: Math.max(0, candles.length - 120), to: candles.length + 3 });
        fitted.current = true;
      }
    }, [candles, indicators]);

    return <div ref={box} className="h-full w-full" />;
  }
);

export default ChartView;
