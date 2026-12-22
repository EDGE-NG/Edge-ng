"use client";

import { useSyncExternalStore } from "react";
import { IconMoon, IconSun } from "./icons";

export type Theme = "light" | "dark" | "system";

/** The theme this browser remembers, or null when it has none. */
export function readStoredTheme(): Theme | null {
  if (typeof window === "undefined") return null;
  try {
    const t = localStorage.getItem("edge-theme");
    if (t === "light" || t === "dark" || t === "system") return t;
  } catch {
    // ignore
  }
  return null;
}

export function getStoredTheme(): Theme {
  return readStoredTheme() ?? "dark";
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

  let resolved = theme;
  if (theme === "system") {
    resolved = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.setAttribute("data-theme", resolved);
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

  const isLight =
    currentTheme === "light" ||
    (currentTheme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: light)").matches);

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
