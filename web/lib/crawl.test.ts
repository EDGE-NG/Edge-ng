import { afterEach, describe, expect, it, vi } from "vitest";
import { appOrigin, appUrl } from "./app-url";
import { PRIVATE_PATHS, PUBLIC_PAGES, robotsRules, sitemapEntries } from "./crawl";

afterEach(() => vi.unstubAllEnvs());

describe("appUrl: APP_URL, else the Vercel production address, else localhost", () => {
  it("uses APP_URL without a trailing slash", () => {
    vi.stubEnv("APP_URL", "https://edge-ng.vercel.app/");
    expect(appUrl("/privacy")).toBe("https://edge-ng.vercel.app/privacy");
  });
  it("falls back to the Vercel production address", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "edge-ng.vercel.app");
    expect(appUrl()).toBe("https://edge-ng.vercel.app");
  });
  it("falls back to localhost", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(appUrl()).toBe("http://localhost:3000");
  });
  it("appOrigin never throws on a badly written APP_URL", () => {
    vi.stubEnv("APP_URL", "edge-ng.vercel.app");
    expect(appOrigin().href).toBe("http://localhost:3000/");
    vi.stubEnv("APP_URL", "https://edge-ng.vercel.app");
    expect(appOrigin().href).toBe("https://edge-ng.vercel.app/");
  });
});

describe("robots.txt and sitemap", () => {
  it("lists only public pages in the sitemap, on the APP_URL host", () => {
    vi.stubEnv("APP_URL", "https://edge-ng.vercel.app");
    expect(sitemapEntries().map((e) => e.url)).toEqual([
      "https://edge-ng.vercel.app/",
      "https://edge-ng.vercel.app/privacy",
      "https://edge-ng.vercel.app/terms",
    ]);
  });
  it("keeps signed-in areas, the API and sign-in steps out", () => {
    const rules = robotsRules().rules;
    const rule = Array.isArray(rules) ? rules[0] : rules;
    expect(rule.disallow).toEqual(expect.arrayContaining(["/app", "/checklist", "/api", "/auth", "/two-step"]));
    expect(rule.allow).toEqual(expect.arrayContaining(["/", "/privacy", "/terms"]));
  });
  it("never lists a private path in the sitemap", () => {
    const privatePaths: readonly string[] = PRIVATE_PATHS;
    for (const page of PUBLIC_PAGES as readonly string[]) {
      expect(privatePaths.some((p) => page === p || page.startsWith(p + "/"))).toBe(false);
    }
  });
  it("points robots.txt at the sitemap on the APP_URL host", () => {
    vi.stubEnv("APP_URL", "https://edge-ng.vercel.app");
    expect(robotsRules().sitemap).toBe("https://edge-ng.vercel.app/sitemap.xml");
  });
});
