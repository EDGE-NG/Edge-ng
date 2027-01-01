import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/crawl";

// /sitemap.xml: pages in lib/crawl.ts
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries();
}
