import type { MetadataRoute } from "next";

/**
 * /manifest.webmanifest (issue #118). iPhone and iPad only allow push alerts
 * for a site added to the Home Screen, and iOS reads this manifest for that.
 * Android uses it for the install prompt. Icons are PNGs drawn from the Edge
 * mark (app/_components/edge-mark.tsx); the maskable one keeps the mark inside
 * Android's safe circle.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Edge",
    short_name: "Edge",
    description:
      "Write down your trading edge, show Edge what your rules look like on a chart, and check every setup against them before you trade.",
    start_url: "/checklist",
    scope: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
