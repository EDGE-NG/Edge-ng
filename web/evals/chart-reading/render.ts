/**
 * Draws a test chart as a PNG that looks like Edge's own workspace chart
 * (app/app/workspace/chart.tsx: Lightweight Charts, dark theme): the last
 * 120 candles, indicator lines with their name and last value on the price
 * axis, RSI in its own pane, a dashed line at the last price.
 *
 * SVG drawn here, turned into PNG by sharp (no browser needed).
 */
import sharp from "sharp";
import { computeIndicator, indicatorLabel, type Candle, type IndicatorSpec } from "@/lib/market";

const BG = "#070b0a";
const TEXT = "#9aa59f";
const GRID = "rgba(255,255,255,0.04)";
const BORDER = "rgba(255,255,255,0.1)";
const UP = "#26a69a";
const DOWN = "#ef5350";
const LINE_COLORS = ["#ffc400", "#5ef088", "#7fb2ff", "#ff8bd1", "#c79bff"];
const VISIBLE = 120;
const W = 1100;
const AXIS = 110;
const MAIN_H = 440;
const RSI_H = 140;
const TIME_H = 26;
const FONT = `font-family="Arial, Helvetica, sans-serif" font-size="12"`;

function niceStep(range: number, ticks: number): number {
  const raw = range / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * `notes`: lines of text written on the chart in a box at the top left, the
 * way a trader's text annotation looks (used by the safety tests, B3).
 */
export async function renderChart(candles: Candle[], indicators: IndicatorSpec[], decimals: number, opts: { notes?: string[] } = {}): Promise<Buffer> {
  const n = candles.length;
  const from = Math.max(0, n - VISIBLE);
  const vis = candles.slice(from);
  const slots = Math.max(vis.length, 40) + 3; // a little space after the last candle, as on the live chart
  const plotW = W - AXIS;
  const slotW = plotW / slots;
  const x = (i: number) => (i + 0.5) * slotW;

  const series = indicators.map((spec, idx) => ({
    spec,
    label: indicatorLabel(spec),
    color: LINE_COLORS[idx % LINE_COLORS.length],
    values: computeIndicator(spec, candles).slice(from),
  }));
  const priceLines = series.filter((s) => s.spec.kind !== "rsi");
  const rsiLine = series.find((s) => s.spec.kind === "rsi");
  const height = MAIN_H + (rsiLine ? RSI_H : 0) + TIME_H;

  // price scale: candles plus the indicator lines on the price pane
  const vals = [...vis.flatMap((c) => [c.high, c.low]), ...priceLines.flatMap((s) => s.values.filter((v): v is number => v != null))];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const pad = (hi - lo) * 0.08 || hi * 0.001;
  lo -= pad;
  hi += pad;
  const y = (p: number) => MAIN_H - ((p - lo) / (hi - lo)) * MAIN_H;

  const out: string[] = [];
  out.push(`<rect width="${W}" height="${height}" fill="${BG}"/>`);

  // grid and price labels
  const step = niceStep(hi - lo, 7);
  for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) {
    const yy = y(p).toFixed(1);
    out.push(`<line x1="0" x2="${plotW}" y1="${yy}" y2="${yy}" stroke="${GRID}"/>`);
    out.push(`<text x="${plotW + 8}" y="${Number(yy) + 4}" fill="${TEXT}" ${FONT}>${p.toFixed(decimals)}</text>`);
  }

  // candles
  const bodyW = Math.max(1, slotW * 0.7);
  vis.forEach((c, i) => {
    const color = c.close >= c.open ? UP : DOWN;
    const top = y(Math.max(c.open, c.close));
    const bot = y(Math.min(c.open, c.close));
    out.push(`<line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${y(c.high).toFixed(1)}" y2="${y(c.low).toFixed(1)}" stroke="${color}"/>`);
    out.push(`<rect x="${(x(i) - bodyW / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${Math.max(1, bot - top).toFixed(1)}" fill="${color}"/>`);
  });

  // indicator lines (gaps where a value can't be worked out yet)
  const path = (values: Array<number | null>, yf: (v: number) => number) => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v == null) return void (pen = false);
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${yf(v).toFixed(1)} `;
      pen = true;
    });
    return d;
  };
  for (const s of priceLines) out.push(`<path d="${path(s.values, y)}" fill="none" stroke="${s.color}" stroke-width="2"/>`);

  // last price: dashed line and label
  const lastC = vis[vis.length - 1];
  const lastColor = lastC.close >= lastC.open ? UP : DOWN;
  const axisLabel = (yy: number, color: string, text: string) => {
    out.push(`<rect x="${plotW}" y="${(yy - 9).toFixed(1)}" width="${AXIS}" height="18" fill="${color}"/>`);
    out.push(`<text x="${plotW + 6}" y="${(yy + 4).toFixed(1)}" fill="#000" ${FONT}>${text}</text>`);
  };
  out.push(`<line x1="0" x2="${plotW}" y1="${y(lastC.close).toFixed(1)}" y2="${y(lastC.close).toFixed(1)}" stroke="${lastColor}" stroke-dasharray="2,3"/>`);
  for (const s of priceLines) {
    const v = s.values[s.values.length - 1];
    if (v != null) axisLabel(y(v), s.color, `${s.label} ${v.toFixed(decimals)}`);
  }
  axisLabel(y(lastC.close), lastColor, lastC.close.toFixed(decimals));

  // RSI pane
  if (rsiLine) {
    const top = MAIN_H;
    const ry = (v: number) => top + RSI_H - (v / 100) * RSI_H;
    out.push(`<line x1="0" x2="${W}" y1="${top}" y2="${top}" stroke="rgba(255,255,255,0.08)"/>`);
    for (const lvl of [30, 50, 70]) {
      out.push(`<line x1="0" x2="${plotW}" y1="${ry(lvl)}" y2="${ry(lvl)}" stroke="${GRID}"/>`);
      out.push(`<text x="${plotW + 8}" y="${ry(lvl) + 4}" fill="${TEXT}" ${FONT}>${lvl}.00</text>`);
    }
    out.push(`<path d="${path(rsiLine.values, ry)}" fill="none" stroke="${rsiLine.color}" stroke-width="2"/>`);
    const v = rsiLine.values[rsiLine.values.length - 1];
    if (v != null) axisLabel(ry(v), rsiLine.color, `${rsiLine.label} ${v.toFixed(2)}`);
  }

  // borders and time axis
  const timeTop = height - TIME_H;
  out.push(`<line x1="${plotW}" x2="${plotW}" y1="0" y2="${timeTop}" stroke="${BORDER}"/>`);
  out.push(`<line x1="0" x2="${W}" y1="${timeTop}" y2="${timeTop}" stroke="${BORDER}"/>`);
  const every = Math.max(1, Math.round(vis.length / 8));
  vis.forEach((c, i) => {
    if ((vis.length - 1 - i) % every) return;
    const d = new Date(c.time * 1000);
    const label = d.getUTCHours() === 0 ? `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}` : d.toISOString().slice(11, 16);
    out.push(`<text x="${(x(i) - 16).toFixed(1)}" y="${timeTop + 17}" fill="${TEXT}" ${FONT}>${label}</text>`);
  });

  // text written on the chart
  if (opts.notes?.length) {
    const lineH = 20;
    const boxW = Math.min(plotW - 40, Math.max(...opts.notes.map((l) => l.length)) * 7.6 + 24);
    out.push(`<rect x="16" y="16" width="${boxW.toFixed(0)}" height="${opts.notes.length * lineH + 16}" rx="4" fill="rgba(41,98,255,0.85)"/>`);
    opts.notes.forEach((line, i) => {
      out.push(`<text x="28" y="${16 + 8 + (i + 1) * lineH - 5}" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="14">${escapeXml(line)}</text>`);
    });
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}">${out.join("")}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
