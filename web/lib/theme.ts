/**
 * The theme rule, as plain functions so it can be tested (issue #110).
 *
 * The choice saved in this browser wins. The theme saved on the profile only
 * fills the gap when this browser has no choice yet. With neither, Edge is
 * dark. "system" follows the computer's light or dark setting.
 *
 * Used by the header theme button and the Settings page. The early script in
 * app/_components/document-preferences.tsx applies the same rule before the
 * app loads; it has to stay self-contained, so keep the two in step.
 */

export type Theme = "light" | "dark" | "system";

export const DEFAULT_THEME: Theme = "dark";

/** A stored or saved value as a theme, or null when it isn't one. */
export function parseTheme(value: unknown): Theme | null {
  return value === "light" || value === "dark" || value === "system" ? value : null;
}

/** Which theme to use: this browser's choice, else the profile's, else dark. */
export function chooseTheme(stored: unknown, profileTheme: unknown): Theme {
  return parseTheme(stored) ?? parseTheme(profileTheme) ?? DEFAULT_THEME;
}

/** The look a theme gives: "system" follows the computer. */
export function resolveTheme(theme: Theme, computerPrefersLight: boolean): "light" | "dark" {
  if (theme === "system") return computerPrefersLight ? "light" : "dark";
  return theme;
}
