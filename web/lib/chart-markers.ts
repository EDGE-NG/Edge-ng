/**
 * Chart markers on evidence examples (V2-EV-3, Figma 66 and 67).
 *
 * Edge's reading marks the price levels that matter for a rule (for example
 * "Last swing low", "Your stop") as horizontal lines on the chart. The trader
 * drags a marker that is in the wrong place, and Edge reads the chart again
 * with that correction.
 *
 * Positions are fractions of the whole image (0 = top / left, 1 = bottom /
 * right), so they survive the image being shown at any size.
 *
 * Markers carry no price (PRD 5.7, never invent a value). In testing
 * (2 to 3 Dec 2026, five drawn charts, gemini-3.5-flash-lite) prices measured
 * from a marker's position against the price axis were 10 to 40 pips out, and
 * a printed price was once given to the wrong line, so only the position is
 * kept: that is what the trader sees and corrects.
 *
 * Pure code: no database, network or AI calls.
 */

export interface ChartMarker {
  label: string;
  /** Vertical position of the level, 0 (top) to 1 (bottom) of the image. */
  y: number;
  /** Horizontal position of the point it refers to, or null for a whole-chart line. */
  x: number | null;
  /** True once the trader has moved it. */
  corrected: boolean;
}

export const MAX_MARKERS = 4;
const MAX_LABEL = 40;

const isFraction = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

/**
 * Clean up the markers the model returned: valid positions only, short
 * labels, no duplicates, at most four. Anything else the model sent is dropped.
 */
export function sanitizeMarkers(raw: unknown): ChartMarker[] {
  if (!Array.isArray(raw)) return [];
  const out: ChartMarker[] = [];
  for (const m of raw) {
    if (!m || typeof m !== "object") continue;
    const r = m as Record<string, unknown>;
    const label = typeof r.label === "string" ? r.label.trim().replace(/\s+/g, " ").slice(0, MAX_LABEL) : "";
    if (!label || !isFraction(r.y)) continue;
    if (out.some((o) => o.label.toLowerCase() === label.toLowerCase())) continue;
    out.push({ label, y: r.y, x: isFraction(r.x) ? r.x : null, corrected: false });
    if (out.length === MAX_MARKERS) break;
  }
  return out;
}

/**
 * Apply the trader's moves (by label) to Edge's markers. Only markers Edge
 * placed can move.
 */
export function applyCorrections(markers: ChartMarker[], moves: Array<{ label: string; y: number }>): ChartMarker[] {
  return markers.map((m) => {
    const move = moves.find((c) => c.label === m.label && isFraction(c.y));
    if (!move || Math.abs(move.y - m.y) < 1e-4) return m;
    return { ...m, y: move.y, corrected: true };
  });
}

/**
 * After Edge reads the chart again, keep every marker the trader moved where
 * they put it; take Edge's new reading for the rest.
 */
export function keepCorrected(previous: ChartMarker[], fresh: ChartMarker[]): ChartMarker[] {
  const fixed = previous.filter((m) => m.corrected);
  const rest = fresh.filter((m) => !fixed.some((f) => f.label.toLowerCase() === m.label.toLowerCase()));
  return [...fixed, ...rest].slice(0, MAX_MARKERS);
}

/**
 * Where every marker now sits, top to bottom, naming the ones the trader
 * moved; given to Edge when it reads the chart again. Empty if nothing moved.
 */
export function correctionNote(markers: ChartMarker[]): string {
  if (!markers.some((m) => m.corrected)) return "";
  const where = [...markers]
    .sort((a, b) => a.y - b.y)
    .map((m) => `"${m.label}" ${Math.round(m.y * 100)}% down the image${m.corrected ? ", moved there by the trader" : ""}`);
  return `Markers, from the top of the chart down: ${where.join("; ")}.`;
}
