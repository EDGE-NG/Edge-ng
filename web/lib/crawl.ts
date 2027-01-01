/**
 * What search engines may crawl (issue #121): app/robots.ts and app/sitemap.ts.
 * Public pages are listed in the sitemap; signed-in areas, the API and the
 * sign-in steps are kept out. Addresses come from APP_URL (lib/app-url.ts).
 */
import type { MetadataRoute } from "next";
import { appUrl } from "./app-url";

/** Public pages, in the sitemap. */
export const PUBLIC_PAGES = ["/", "/privacy", "/terms"] as const;

/** Signed-in areas, the API and sign-in steps: never crawled. */
export const PRIVATE_PATHS = [
  "/app",
  "/checklist",
  "/chat",
  "/api",
  "/auth",
  "/two-step",
  "/verify-email",
  "/reset-password",
] as const;

export function robotsRules(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: [...PUBLIC_PAGES], disallow: [...PRIVATE_PATHS] },
    sitemap: appUrl("/sitemap.xml"),
  };
}

export function sitemapEntries(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map((path) => ({
    url: appUrl(path),
    changeFrequency: path === "/" ? "weekly" : "yearly",
    priority: path === "/" ? 1 : 0.3,
  }));
}
