"use client";

import { useSyncExternalStore } from "react";
import { chooseTheme, parseTheme, resolveTheme, type Theme } from "@/lib/theme";
import { IconMoon, IconSun } from "./icons";

export type { Theme };

function computerPrefersLight() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches;
}

/** The theme this browser remembers, or null when it has none. */
export function readStoredTheme(): Theme | null {
  if (typeof window === "undefined") return null;
  try {
    return parseTheme(localStorage.getItem("edge-theme"));
  } catch {
    return null;
  }
}

export function getStoredTheme(): Theme {
  return chooseTheme(readStoredTheme(), null);
}

/** Save the choice to the signed-in profile so other pages and devices agree. */
export async function saveThemeToProfile(theme: Theme) {
  try {
    await fetch("/api/settings/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme }),
    });
  } catch {
    // A display choice must never block the page.
  }
}

export function applyTheme(theme: Theme) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("edge-theme", theme);
  } catch {
    // ignore
  }

  document.documentElement.setAttribute("data-theme", resolveTheme(theme, computerPrefersLight()));
  window.dispatchEvent(new CustomEvent("edge:theme-changed", { detail: theme }));
}

function subscribeTheme(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("edge:theme-changed", callback);
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  mq.addEventListener("change", callback);
  return () => {
    window.removeEventListener("edge:theme-changed", callback);
    mq.removeEventListener("change", callback);
  };
}

function getThemeSnapshot(): Theme {
  return getStoredTheme();
}

function getServerSnapshot(): Theme {
  return "dark";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const currentTheme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerSnapshot);

  const isLight = resolveTheme(currentTheme, computerPrefersLight()) === "light";

  function toggle() {
    const next: Theme = isLight ? "dark" : "light";
    applyTheme(next);
    void saveThemeToProfile(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`icon-btn h-8 w-8 rounded-full border border-line text-muted transition hover:border-accent/50 hover:text-ink ${className}`}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
      title={isLight ? "Switch to dark theme" : "Switch to light theme"}
    >
      {isLight ? <IconMoon className="h-4 w-4" /> : <IconSun className="h-4 w-4 text-accent" />}
    </button>
  );
}
