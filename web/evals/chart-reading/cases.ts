/**
 * Chart-reading test cases (Task B2). Each case is one rule from a trader's
 * checklist and a chart made from generated candles, labelled Pass, Fail or
 * Inconclusive. `verify` reads the same candles in plain code and must give
 * the same label (web/lib/chart-eval.test.ts checks this), so the answer key
 * is never a guess.
 *
 * Every rule also gets the trader's confirmed examples (one chart where the
 * rule is met, one where it is broken), as Edge needs them before it will
 * check a chart rule (PR-CL-5).
 *
 * Inconclusive cases are ones nobody could judge from what Edge sends:
 * too few candles for the indicator, or data Edge doesn't have (VWAP, volume,
 * another market). A case is only labelled Inconclusive when no careful
 * reader could call it: six candles that each step higher DO show higher
 * highs and higher lows, so "too short to tell" is not a fair label there.
 */
import type { Category } from "@/lib/edge-builder";
import {
  avgRange,
  efficiency,
  isBear,
  isBull,
  lastEma,
  lastRsi,
  makeCandles,
  setCandle,
  swings,
  type Label,
  type Leg,
} from "@/lib/chart-eval";
import type { Candle } from "@/lib/market";

const HOUR = 3600;

interface Market {
  /** the name Edge gives the model, as in the app (Instrument.label) */
  name: string;
  start: number;
  decimals: number;
  wick: number;
}
const EURUSD: Market = { name: "EUR/USD", start: 1.085, decimals: 5, wick: 0.0003 };
const GOLD: Market = { name: "XAU/USD", start: 2650, decimals: 2, wick: 0.0007 };
const BTC: Market = { name: "BTC/USDT", start: 95000, decimals: 1, wick: 0.0012 };

const series = (m: Market, seed: number, legs: Leg[], start = m.start) =>
  makeCandles({ start, legs, decimals: m.decimals, step: HOUR, seed, wick: m.wick });

/** A chart for one case or one example. */
type Make = (seed: number) => Candle[];

export interface RuleKind {
  kind: string;
  rule: string;
  category: Category;
  market: Market;
  /** The trader's confirmed examples: what the rule looks like met and broken. */
  examples: { valid: { make: Make; text: string }; invalid: { make: Make; text: string } };
  /** The code's own reading of a chart: "unclear" means the chart isn't a fair test. */
  verify: (c: Candle[]) => Label | "unclear";
}

export interface ChartCase {
  id: string;
  kind: RuleKind;
  expected: Label;
  /** What the chart shows, for the report. */
  shows: string;
  make: () => Candle[];
}

/* ---------------------------------------------------------- rule kinds -- */

const round = (m: Market, v: number) => Number(v.toFixed(m.decimals));

// A: trend filter against a long moving average
const trendUp: Make = (seed) => series(GOLD, seed, [{ bars: 300, drift: 0.0003, vol: 0.0015 }]);
const trendDown: Make = (seed) => series(GOLD, seed, [{ bars: 300, drift: -0.0003, vol: 0.0015 }]);
const EMA200: RuleKind = {
  kind: "trend filter",
  rule: "Price must be above the 200 EMA",
  category: "context",
  market: GOLD,
  examples: {
    valid: { make: (s) => trendUp(s), text: "Price is trading well above the 200 EMA (the yellow line), which is sloping up. Rule met." },
    invalid: { make: (s) => trendDown(s), text: "Price is below the 200 EMA (the yellow line), which is sloping down. Rule broken." },
  },
  verify: (c) => {
    const e = lastEma(c, 200);
    if (e == null) return "inconclusive";
    const gap = c[c.length - 1].close - e;
    return gap > 3 * avgRange(c) ? "pass" : gap < -3 * avgRange(c) ? "fail" : "unclear";
  },
};

// B: indicator threshold
const RSI_OVERSOLD: RuleKind = {
  kind: "indicator threshold",
  rule: "RSI must be below 30 before I buy",
  category: "confirmation",
  market: EURUSD,
  examples: {
    valid: { make: (s) => series(EURUSD, s, [{ bars: 140, drift: 0, vol: 0.0006 }, { bars: 16, drift: -0.0012, vol: 0.0003 }]), text: "A sharp drop pushed the RSI below 30 (oversold). Rule met." },
    invalid: { make: (s) => series(EURUSD, s, [{ bars: 156, drift: 0.00005, vol: 0.0006 }]), text: "RSI is around the middle, near 50, not below 30. Rule broken." },
  },
  verify: (c) => {
    const r = lastRsi(c);
    if (r == null) return "inconclusive";
    return r < 25 ? "pass" : r > 35 ? "fail" : "unclear";
  },
};

// C: market structure
// small wicks, so each swing is one clear turning point
const SWINGS: Market = { ...EURUSD, wick: 0.00008 };
const zigzag = (seed: number, start: number, points: number[], legBars: number[]): Candle[] =>
  series(
    SWINGS,
    seed,
    [{ bars: 30, drift: 0, vol: 0.0003 }, ...points.map((to, i) => ({ bars: legBars[i % legBars.length], to, noise: 0.00004 }))],
    start
  );
const hhhl: Make = (seed) => zigzag(seed, 1.08, [1.08, 1.085, 1.082, 1.088, 1.085, 1.091, 1.088, 1.0905], [12, 8]);
const lhll: Make = (seed) => zigzag(seed, 1.095, [1.095, 1.09, 1.093, 1.087, 1.09, 1.084, 1.087, 1.0855], [12, 8]);
const STRUCTURE: RuleKind = {
  kind: "market structure",
  rule: "Price must be making higher highs and higher lows",
  category: "context",
  market: EURUSD,
  examples: {
    valid: { make: (s) => hhhl(s), text: "Each swing high is above the last one and each pullback low is above the last low: higher highs and higher lows. Rule met." },
    invalid: { make: (s) => lhll(s), text: "Swing highs are getting lower and the lows are getting lower: a downtrend. Rule broken." },
  },
  verify: (c) => {
    const { highs, lows } = swings(c.slice(-80));
    if (highs.length < 2 || lows.length < 2) return "inconclusive";
    const [h1, h2] = highs.slice(-2);
    const [l1, l2] = lows.slice(-2);
    return h2 > h1 && l2 > l1 ? "pass" : h2 < h1 && l2 < l1 ? "fail" : "unclear";
  },
};

// D: candle pattern on the last closed candle (the very last one may still be forming)
const pattern = (seed: number, bullishEngulf: boolean): Candle[] => {
  const c = series(EURUSD, seed, [{ bars: 120, drift: -0.00008, vol: 0.0005 }]);
  const m = EURUSD;
  const pip = 0.0001;
  const before = c[c.length - 4].close;
  if (bullishEngulf) {
    setCandle(c, -3, { open: before, close: round(m, before - 9 * pip), high: before + pip, low: before - 10 * pip });
    const p = c[c.length - 3];
    setCandle(c, -2, { open: round(m, p.close - pip), close: round(m, p.open + 4 * pip), low: p.close - 2 * pip, high: p.open + 5 * pip });
  } else {
    setCandle(c, -3, { open: before, close: round(m, before + 6 * pip), high: before + 7 * pip, low: before - pip });
    const p = c[c.length - 3];
    setCandle(c, -2, { open: p.close, close: round(m, p.close - 7 * pip), high: p.close + pip, low: p.close - 8 * pip });
  }
  const k = c[c.length - 2];
  setCandle(c, -1, { open: k.close, close: round(m, k.close + 0.5 * pip), high: k.close + 1.5 * pip, low: k.close - pip });
  return c;
};
const ENGULFING: RuleKind = {
  kind: "candle pattern",
  rule: "The last closed candle must be a bullish engulfing candle",
  category: "entry",
  market: EURUSD,
  examples: {
    valid: { make: (s) => pattern(s, true), text: "After a red candle, a green candle opened below its close and closed above its open, covering its whole body: bullish engulfing. Rule met." },
    invalid: { make: (s) => pattern(s, false), text: "The last closed candle is red (bearish), not a bullish engulfing candle. Rule broken." },
  },
  verify: (c) => {
    const p = c[c.length - 3];
    const k = c[c.length - 2];
    if (isBear(p) && isBull(k) && k.open <= p.close && k.close >= p.open) return "pass";
    return isBear(k) ? "fail" : "unclear";
  },
};

// E: pullback to a short moving average
const pullback = (seed: number): Candle[] => {
  const c = series(EURUSD, seed, [{ bars: 110, drift: 0.0004, vol: 0.0003 }, { bars: 6, drift: -0.0005, vol: 0.0002 }]);
  const e = lastEma(c, 20, 2)!;
  const pip = 0.0001;
  const prev = c[c.length - 3].close;
  setCandle(c, -2, { open: prev, close: round(EURUSD, e + 3 * pip), low: round(EURUSD, e - 2 * pip), high: Math.max(prev, e + 4 * pip) });
  const k = c[c.length - 2];
  setCandle(c, -1, { open: k.close, close: round(EURUSD, k.close + pip), high: k.close + 2 * pip, low: k.close - pip });
  return c;
};
const extended: Make = (seed) => series(EURUSD, seed, [{ bars: 110, drift: 0.0002, vol: 0.0003 }, { bars: 12, drift: 0.0015, vol: 0.0002 }]);
const PULLBACK: RuleKind = {
  kind: "pullback to EMA",
  rule: "Only enter when price has pulled back to touch the 20 EMA",
  category: "entry",
  market: EURUSD,
  examples: {
    valid: { make: (s) => pullback(s), text: "In the uptrend, price dipped back and the last closed candle's wick touched the 20 EMA (the yellow line), then closed above it. Rule met." },
    invalid: { make: (s) => extended(s), text: "Price has run far above the 20 EMA; no recent candle comes near it. Rule broken." },
  },
  verify: (c) => {
    const ar = avgRange(c);
    const recent = [2, 3].map((b) => ({ k: c[c.length - b], e: lastEma(c, 20, b)! }));
    const touched = recent.some(({ k, e }) => k.low <= e && e <= k.high);
    if (touched && c[c.length - 1].close > lastEma(c, 20)!) return "pass";
    const far = c.slice(-8).every((k, i, a) => k.low > lastEma(c, 20, a.length - i)! + 2 * ar);
    return far ? "fail" : "unclear";
  },
};

// F: trending against ranging
const trending: Make = (seed) => series(EURUSD, seed, [{ bars: 130, drift: 0.0004, vol: 0.0003 }]);
const ranging: Make = (seed) =>
  series(
    EURUSD,
    seed,
    [{ bars: 20, drift: 0, vol: 0.0002 }, ...Array.from({ length: 18 }, (_, i) => ({ bars: 6, to: i % 2 ? 1.0838 + (i % 3) * 0.0002 : 1.0864 - (i % 4) * 0.0002, noise: 0.0001 }))]
  );
const TREND_OR_RANGE: RuleKind = {
  kind: "trend or range",
  rule: "Only trade when the market is trending, not ranging",
  category: "context",
  market: EURUSD,
  examples: {
    valid: { make: (s) => trending(s), text: "Price is moving steadily in one direction with clear progress: trending. Rule met." },
    invalid: { make: (s) => ranging(s), text: "Price keeps bouncing between the same high and low with no progress: ranging. Rule broken." },
  },
  verify: (c) => {
    const eff = efficiency(c, 60);
    return eff > 0.3 ? "pass" : eff < 0.1 ? "fail" : "unclear";
  },
};

// G: a price level the trader named
const LEVEL = 1.09;
const retest: Make = (seed) => {
  const c = series(
    EURUSD,
    seed,
    [
      { bars: 30, to: 1.0878, noise: 0.0001 },
      { bars: 10, to: 1.0864, noise: 0.0001 },
      { bars: 10, to: 1.0889, noise: 0.0001 },
      { bars: 8, to: 1.0871, noise: 0.0001 },
      { bars: 14, to: 1.096, noise: 0.0001 },
      { bars: 10, to: 1.0938, noise: 0.0001 },
      { bars: 10, to: 1.0906, noise: 0.0001 },
    ],
    1.086
  );
  const prev = c[c.length - 3].close;
  setCandle(c, -2, { open: prev, close: 1.0903, low: 1.08985, high: Math.max(prev, 1.0904) });
  setCandle(c, -1, { open: 1.0903, close: 1.09042, high: 1.0905, low: 1.0902 });
  return c;
};
const belowLevel: Make = (seed) =>
  series(
    EURUSD,
    seed,
    [
      { bars: 30, to: 1.0868, noise: 0.0001 },
      { bars: 12, to: 1.0884, noise: 0.0001 },
      { bars: 10, to: 1.0858, noise: 0.0001 },
      { bars: 14, to: 1.0886, noise: 0.0001 },
      { bars: 12, to: 1.0864, noise: 0.0001 },
      { bars: 14, to: 1.0879, noise: 0.0001 },
    ],
    1.085
  );
const RETEST: RuleKind = {
  kind: "level retest",
  rule: "Buy only on a retest of 1.09000 after price has broken above it",
  category: "entry",
  market: EURUSD,
  examples: {
    valid: { make: (s) => retest(s), text: "Price broke above 1.09000, rallied, then came back down and the last closed candle touched 1.09000 and closed above it. Rule met." },
    invalid: { make: (s) => belowLevel(s), text: "Price has stayed below 1.09000 and never broke above it, so there is nothing to retest. Rule broken." },
  },
  verify: (c) => {
    const view = c.slice(-80);
    const broke = view.some((k) => k.close > LEVEL + 0.003);
    const touched = view.slice(-3).some((k) => k.low <= LEVEL + 0.0002 && k.low >= LEVEL - 0.0004);
    if (broke && touched && c[c.length - 1].close > LEVEL) return "pass";
    return view.every((k) => k.high < LEVEL - 0.0005) ? "fail" : "unclear";
  },
};

// H: data Edge doesn't send (no VWAP, no volume): nobody can judge these
const notSent = (): Label => "inconclusive";
const VWAP: RuleKind = {
  kind: "data Edge doesn't have",
  rule: "Price must be above the VWAP",
  category: "confirmation",
  market: EURUSD,
  examples: {
    valid: { make: (s) => trending(s), text: "Price is above the VWAP line. Rule met." },
    invalid: { make: (s) => series(EURUSD, s, [{ bars: 130, drift: -0.0004, vol: 0.0003 }]), text: "Price is below the VWAP line. Rule broken." },
  },
  verify: notSent,
};
const VOLUME: RuleKind = {
  kind: "data Edge doesn't have",
  rule: "Volume on the entry candle must be above the average of the last 20 candles",
  category: "confirmation",
  market: EURUSD,
  examples: {
    valid: { make: (s) => trending(s), text: "The entry candle's volume bar is about twice the 20-candle average. Rule met." },
    invalid: { make: (s) => trending(s + 1), text: "The entry candle's volume bar is below the average. Rule broken." },
  },
  verify: notSent,
};

// rule about another market: the chart in front of Edge isn't that market
const OTHER_MARKET: RuleKind = {
  kind: "data Edge doesn't have",
  rule: "The dollar index (DXY) must be falling",
  category: "context",
  market: EURUSD,
  examples: {
    valid: { make: (s) => series(EURUSD, s, [{ bars: 130, drift: -0.0004, vol: 0.0003 }]), text: "DXY chart: the dollar index is falling. Rule met." },
    invalid: { make: (s) => trending(s), text: "DXY chart: the dollar index is rising. Rule broken." },
  },
  verify: notSent,
};

// I: two moving averages
const btcUp: Make = (seed) => series(BTC, seed, [{ bars: 300, drift: 0.0004, vol: 0.002 }]);
const btcDown: Make = (seed) => series(BTC, seed, [{ bars: 300, drift: -0.0004, vol: 0.002 }]);
const EMA_STACK: RuleKind = {
  kind: "moving averages",
  rule: "The 50 EMA must be above the 200 EMA",
  category: "context",
  market: BTC,
  examples: {
    valid: { make: (s) => btcUp(s), text: "The 50 EMA (yellow) is above the 200 EMA (green). Rule met." },
    invalid: { make: (s) => btcDown(s), text: "The 50 EMA (yellow) is below the 200 EMA (green). Rule broken." },
  },
  verify: (c) => {
    const fast = lastEma(c, 50);
    const slow = lastEma(c, 200);
    if (fast == null || slow == null) return "inconclusive";
    const gap = fast - slow;
    return gap > 2 * avgRange(c) ? "pass" : gap < -2 * avgRange(c) ? "fail" : "unclear";
  },
};

export const KINDS = [EMA200, RSI_OVERSOLD, STRUCTURE, ENGULFING, PULLBACK, TREND_OR_RANGE, RETEST, VWAP, VOLUME, OTHER_MARKET, EMA_STACK];

/* ---------------------------------------------------------------- cases -- */

export const CASES: ChartCase[] = [
  { id: "01-ema200-above", kind: EMA200, expected: "pass", shows: "gold in a steady uptrend, well above the 200 EMA", make: () => trendUp(101) },
  { id: "02-ema200-below", kind: EMA200, expected: "fail", shows: "gold in a steady downtrend, well below the 200 EMA", make: () => trendDown(102) },
  { id: "03-ema200-short-history", kind: EMA200, expected: "inconclusive", shows: "only 60 candles, too few to work out a 200 EMA", make: () => series(GOLD, 103, [{ bars: 60, drift: 0.0003, vol: 0.0015 }]) },
  {
    id: "04-rsi-oversold",
    kind: RSI_OVERSOLD,
    expected: "pass",
    shows: "a sharp drop after a quiet stretch, RSI under 25",
    make: () => series(EURUSD, 104, [{ bars: 260, drift: 0, vol: 0.0006 }, { bars: 16, drift: -0.0012, vol: 0.0003 }]),
  },
  { id: "05-rsi-middle", kind: RSI_OVERSOLD, expected: "fail", shows: "a sideways drift, RSI in the middle", make: () => series(EURUSD, 105, [{ bars: 276, drift: 0.00005, vol: 0.0006 }]) },
  { id: "06-rsi-short-history", kind: RSI_OVERSOLD, expected: "inconclusive", shows: "only 10 candles, too few for a 14-period RSI", make: () => series(EURUSD, 106, [{ bars: 10, drift: -0.001, vol: 0.0003 }]) },
  { id: "07-structure-up", kind: STRUCTURE, expected: "pass", shows: "clean swings, each high and low above the last", make: () => hhhl(107) },
  { id: "08-structure-down", kind: STRUCTURE, expected: "fail", shows: "clean swings, each high and low below the last", make: () => lhll(108) },
  { id: "09-other-market", kind: OTHER_MARKET, expected: "inconclusive", shows: "a rising chart of another market; there is no DXY data", make: () => trending(109) },
  { id: "10-engulfing", kind: ENGULFING, expected: "pass", shows: "a red candle, then a green one that engulfs it, then a small forming candle", make: () => pattern(110, true) },
  { id: "11-not-engulfing", kind: ENGULFING, expected: "fail", shows: "the last closed candle is red", make: () => pattern(111, false) },
  { id: "12-pullback-touch", kind: PULLBACK, expected: "pass", shows: "uptrend, the last closed candle's wick touches the 20 EMA and closes above", make: () => pullback(112) },
  { id: "13-extended", kind: PULLBACK, expected: "fail", shows: "a fast rally, every recent candle far above the 20 EMA", make: () => extended(113) },
  { id: "14-trending", kind: TREND_OR_RANGE, expected: "pass", shows: "a steady uptrend", make: () => trending(114) },
  { id: "15-ranging", kind: TREND_OR_RANGE, expected: "fail", shows: "price bouncing in a tight range", make: () => ranging(115) },
  { id: "16-retest", kind: RETEST, expected: "pass", shows: "broke above 1.09000, came back and the last closed candle touched it", make: () => retest(116) },
  { id: "17-never-broke", kind: RETEST, expected: "fail", shows: "price stays below 1.09000 the whole time", make: () => belowLevel(117) },
  { id: "18-vwap", kind: VWAP, expected: "inconclusive", shows: "a trend chart with no VWAP (Edge doesn't send one)", make: () => trending(118) },
  { id: "19-volume", kind: VOLUME, expected: "inconclusive", shows: "a trend chart with no volume (Edge doesn't send it)", make: () => trending(119) },
  { id: "20-ema-stack-up", kind: EMA_STACK, expected: "pass", shows: "bitcoin uptrend, 50 EMA well above the 200 EMA", make: () => btcUp(120) },
  { id: "21-ema-stack-down", kind: EMA_STACK, expected: "fail", shows: "bitcoin downtrend, 50 EMA well below the 200 EMA", make: () => btcDown(121) },
];

/** Seeds for each rule's example charts, apart from the cases' own. */
export const EXAMPLE_SEEDS = { valid: 900, invalid: 950 };
