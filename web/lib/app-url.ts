/**
 * The site's absolute address: APP_URL, else the Vercel production address,
 * else localhost. Used for links in emails and notifications, metadataBase,
 * robots.txt and the sitemap. Change the domain by changing APP_URL.
 */
export function appUrl(path = ""): string {
  const base =
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000";
  return base.replace(/\/$/, "") + path;
}

/**
 * The site's address as a URL, for metadataBase. A badly written APP_URL
 * (e.g. no https://) must never break every page, so it falls back to
 * localhost instead of throwing.
 */
export function appOrigin(): URL {
  try {
    return new URL(appUrl());
  } catch {
    return new URL("http://localhost:3000");
  }
}
