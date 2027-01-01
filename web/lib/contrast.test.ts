/**
 * Contrast check for Edge's themes (WCAG 2.2 AA, issue #114).
 *
 * Reads the real colour tokens from app/globals.css (dark, light, and the
 * .theme-dark auth scene) and the chart colours from lib/chart-colors.ts,
 * then checks every pair listed below. Text needs 4.5:1; icons, chart
 * lines, field borders and focus rings need 3:1.
 *
 * If you add a colour pairing to the UI, add it here too.
 * Run: npm test -w web -- contrast
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CHART_COLORS } from "./chart-colors";
import { AA, contrast, parseColor, readColorTokens, withAlpha, type Rgba } from "./contrast";

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");
const dark = readColorTokens(css, "@theme");
const themes: Record<string, Record<string, string>> = {
  dark,
  light: { ...dark, ...readColorTokens(css, 'html[data-theme="light"]') },
  "auth (.theme-dark)": { ...dark, ...readColorTokens(css, ".theme-dark") },
};

/** "ink", "ink/70" (70% opacity), or a literal colour. */
function colour(t: Record<string, string>, spec: string): Rgba {
  const [name, pct] = spec.split("/");
  const raw = name.startsWith("#") || name.startsWith("rgb") ? name : t[name];
  if (!raw) throw new Error(`Unknown colour token: ${name}`);
  const c = parseColor(raw);
  return pct ? withAlpha(c, Number(pct) / 100) : c;
}

/** [where it is used, foreground, background layers (top first), minimum] */
type Pair = [string, string, string[], number];

const TEXT = AA.text;
const UI = AA.ui;
const PAIRS: Pair[] = [
  // body and secondary text on every surface
  ...["bg", "surface", "panel", "card-a", "card-b"].flatMap((s): Pair[] => [
    [`body text on ${s}`, "ink", [s], TEXT],
    [`muted text on ${s}`, "muted", [s], TEXT],
    [`links and green text on ${s}`, "accent", [s], TEXT],
  ]),
  ["timeframe chip (muted on track)", "muted", ["track", "surface"], TEXT],
  ["neutral tag", "muted", ["ink/6", "surface"], TEXT],
  ["ticket labels (ink/70)", "ink/70", ["surface"], TEXT],
  ["chat composer hint (ink/62)", "ink/62", ["surface"], TEXT],
  ["approved result title (accent on pass-bg)", "accent", ["pass-bg", "surface"], TEXT],
  ["Buy side tag (accent on accent/12)", "accent", ["accent/12", "surface"], TEXT],
  ["Sell side tag (fail on fail/12)", "fail", ["fail/12", "surface"], TEXT],
  // buttons
  ["green button", "on-accent", ["accent"], TEXT],
  ["green button, hover", "on-accent", ["accent-hover"], TEXT],
  ["main button", "btn-main-fg", ["btn-main-bg"], TEXT],
  ["main button, hover", "btn-main-fg", ["btn-main-hover"], TEXT],
  ["Sell and Delete account buttons", "on-fail", ["fail"], TEXT],
  ["Sell and Delete account buttons, hover", "on-fail", ["fail/90", "surface"], TEXT],
  // pass / fail / needs evidence (always with an icon and words too)
  ["pass tag", "pass", ["pass-bg", "surface"], TEXT],
  ["fail tag", "fail", ["err-bg", "surface"], TEXT],
  ["needs-evidence tag", "maybe", ["warn-bg", "surface"], TEXT],
  ["needs-evidence chip (maybe on maybe/10)", "maybe", ["maybe/10", "surface"], TEXT],
  ...["bg", "surface"].flatMap((s): Pair[] => [
    [`pass text on ${s}`, "pass", [s], TEXT],
    [`fail text on ${s}`, "fail", [s], TEXT],
    [`needs-evidence text on ${s}`, "maybe", [s], TEXT],
  ]),
  ["result seal and rule icon on green", "bg", ["accent"], UI],
  ["result seal and rule icon on red", "bg", ["fail"], UI],
  ["result seal and rule icon on amber", "bg", ["maybe"], UI],
  // form fields
  ["field placeholder", "placeholder", ["input-bg", "surface"], TEXT],
  ["journal search placeholder (surface/50 field on the page)", "placeholder", ["surface/50", "bg"], TEXT],
  ["field border", "input-line", ["input-bg", "surface"], UI],
  ["field border on a card", "input-line", ["card-b"], UI],
  ["field border on a panel", "input-line", ["panel"], UI],
  ["field focus border", "accent", ["input-bg", "surface"], UI],
  // keyboard focus ring (drawn 3px outside the element, on the page)
  ...["bg", "surface", "panel", "card-b"].map((s): Pair => [`focus ring on ${s}`, "soft", [s], UI]),
];

for (const [name, t] of Object.entries(themes)) {
  describe(`contrast: ${name} theme`, () => {
    it.each(PAIRS)("%s", (_where, fg, bg, min) => {
      const ratio = contrast(colour(t, fg), ...bg.map((b) => colour(t, b)));
      // WCAG: no rounding up, 4.499 is a fail
      expect(ratio).toBeGreaterThanOrEqual(min);
    });
  });
}

describe("contrast: workspace chart", () => {
  for (const [name, c] of Object.entries(CHART_COLORS)) {
    const bg = parseColor(c.background);
    it(`${name}: axis labels`, () => {
      expect(contrast(parseColor(c.text), bg)).toBeGreaterThanOrEqual(TEXT);
    });
    it.each([
      ["up candle", c.up],
      ["down candle", c.down],
      ...c.lines.map((l, i) => [`indicator line ${i + 1}`, l]),
    ])(`${name}: %s`, (_what, fg) => {
      expect(contrast(parseColor(fg), bg)).toBeGreaterThanOrEqual(UI);
    });
  }
});

describe("contrast maths", () => {
  it("matches the WCAG reference values", () => {
    expect(contrast(parseColor("#000"), parseColor("#fff"))).toBeCloseTo(21, 5);
    expect(contrast(parseColor("#777777"), parseColor("#ffffff"))).toBeCloseTo(4.48, 2);
    expect(contrast(parseColor("#fff"), parseColor("#fff"))).toBe(1);
  });

  it("paints translucent colours over what is underneath", () => {
    // 50% black over white is rgb(127.5,127.5,127.5), 3.98:1 against white
    expect(contrast(parseColor("rgba(0,0,0,0.5)"), parseColor("#ffffff"))).toBeCloseTo(3.98, 2);
  });

  it("rejects what is not a colour", () => {
    expect(() => parseColor("var(--x)")).toThrow();
  });

  it("reads tokens from a CSS block", () => {
    expect(readColorTokens(".a {\n  --color-ink: #111;\n  --size: 2px;\n}", ".a")).toEqual({ ink: "#111" });
  });
});
