import type { MetadataRoute } from "next";
import { robotsRules } from "@/lib/crawl";

// /robots.txt: rules in lib/crawl.ts
export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
