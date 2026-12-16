import { describe, expect, it } from "vitest";
import { applyCorrections, correctionNote, keepCorrected, sanitizeMarkers, type ChartMarker } from "./chart-markers";

describe("sanitizeMarkers", () => {
  it("keeps the label and position, and drops anything else (no prices)", () => {
    const out = sanitizeMarkers([
      { label: "Last swing low", y: 0.5, x: 0.6, price: 1.0777 },
      { label: "Your stop", y: 0.7, x: null, price: 1.0751, printed: true },
    ]);
    expect(out).toEqual([
      { label: "Last swing low", y: 0.5, x: 0.6, corrected: false },
      { label: "Your stop", y: 0.7, x: null, corrected: false },
    ]);
  });
  it("drops bad entries and duplicates, and keeps at most four", () => {
    const out = sanitizeMarkers([
      { label: "", y: 0.5 },
      { label: "Off the chart", y: 1.2 },
      { label: "No position" },
      { label: "A", y: 0.1 },
      { label: "a", y: 0.2 },
      { label: "B", y: 0.3 },
      { label: "C", y: 0.4 },
      { label: "D", y: 0.5 },
      { label: "E", y: 0.6 },
      "junk",
      null,
    ]);
    expect(out.map((m) => m.label)).toEqual(["A", "B", "C", "D"]);
    expect(sanitizeMarkers("nope")).toEqual([]);
  });
  it("tidies and shortens labels, and ignores a bad x", () => {
    const out = sanitizeMarkers([
      { label: "  Last   swing low ", y: 0.5, x: 7 },
      { label: "x".repeat(80), y: 0.6 },
    ]);
    expect(out[0]).toMatchObject({ label: "Last swing low", x: null });
    expect(out[1].label).toHaveLength(40);
  });
});

const base = (): ChartMarker[] => [
  { label: "Last swing low", y: 0.5, x: 0.6, corrected: false },
  { label: "Your stop", y: 0.7, x: null, corrected: false },
];

describe("applyCorrections", () => {
  it("moves the marker and marks it as the trader's", () => {
    const out = applyCorrections(base(), [{ label: "Last swing low", y: 0.75 }]);
    expect(out[0]).toEqual({ label: "Last swing low", y: 0.75, x: 0.6, corrected: true });
    expect(out[1]).toEqual(base()[1]);
  });
  it("ignores labels Edge didn't mark, bad positions and no-op moves", () => {
    expect(applyCorrections(base(), [{ label: "Made up", y: 0.2 }])).toEqual(base());
    expect(applyCorrections(base(), [{ label: "Your stop", y: 2 }])).toEqual(base());
    expect(applyCorrections(base(), [{ label: "Your stop", y: 0.7 }])).toEqual(base());
  });
});

describe("keepCorrected", () => {
  it("keeps the trader's markers when Edge reads again", () => {
    const moved = applyCorrections(base(), [{ label: "Last swing low", y: 0.75 }]);
    const fresh = sanitizeMarkers([
      { label: "last swing low", y: 0.48 },
      { label: "Your stop", y: 0.71 },
    ]);
    expect(keepCorrected(moved, fresh).map((m) => [m.label, m.y])).toEqual([
      ["Last swing low", 0.75],
      ["Your stop", 0.71],
    ]);
  });
});

describe("correctionNote", () => {
  it("lists every marker top to bottom and names the ones the trader moved", () => {
    const moved = applyCorrections(base(), [{ label: "Last swing low", y: 0.75 }]);
    expect(correctionNote(moved)).toBe(
      'Markers, from the top of the chart down: "Your stop" 70% down the image; "Last swing low" 75% down the image, moved there by the trader.'
    );
  });
  it("says nothing when nothing moved", () => {
    expect(correctionNote(base())).toBe("");
  });
});
