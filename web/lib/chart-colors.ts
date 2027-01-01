/**
 * Colours for the workspace chart (app/app/workspace/chart.tsx), one set per
 * theme. Kept here so lib/contrast.test.ts can check them against the chart
 * background (WCAG 2.2 AA: 4.5:1 for axis text, 3:1 for candles and lines).
 *
 * The dark set is unchanged from before #114. The light set uses a darker
 * up candle and darker indicator lines, because the dark-theme ones were
 * 1.5 to 3.0:1 on white.
 */

export interface ChartColors {
  background: string;
  text: string;
  separator: string;
  grid: string;
  border: string;
  up: string;
  down: string;
  /** Indicator lines, in the order indicators are added. */
  lines: readonly string[];
}

export const CHART_COLORS: Record<"dark" | "light", ChartColors> = {
  dark: {
    background: "#070b0a",
    text: "#9aa59f",
    separator: "rgba(255,255,255,0.08)",
    grid: "rgba(255,255,255,0.04)",
    border: "rgba(255,255,255,0.1)",
    up: "#26a69a",
    down: "#ef5350",
    lines: ["#ffc400", "#5ef088", "#7fb2ff", "#ff8bd1", "#c79bff"],
  },
  light: {
    background: "#ffffff",
    text: "#57605b",
    separator: "rgba(0,0,0,0.08)",
    grid: "rgba(0,0,0,0.05)",
    border: "rgba(0,0,0,0.12)",
    up: "#0f8a7e",
    down: "#ef5350",
    lines: ["#9a6d00", "#0f8a45", "#2f6fd6", "#c0368f", "#8a4fd6"],
  },
};

export function chartColors(light: boolean): ChartColors {
  return CHART_COLORS[light ? "light" : "dark"];
}

export function lineColor(colors: ChartColors, index: number): string {
  return colors.lines[index % colors.lines.length];
}
