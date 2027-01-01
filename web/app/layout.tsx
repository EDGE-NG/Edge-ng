import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { DocumentFonts, documentPreferencesScript } from "./_components/document-preferences";
import OfflineBoundary from "./_components/offline-boundary";
import { Toaster } from "./_components/toaster";

export const metadata: Metadata = {
  title: "Edge – Follow the trading rules you set",
  description:
    "Write down your trading edge, show Edge what your rules look like on a chart, and check every setup against them before you trade.",
  // Home Screen app on iPhone and iPad (needed for push alerts there); the
  // manifest is app/manifest.ts and the icon app/apple-icon.png
  appleWebApp: { capable: true, title: "Edge", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <DocumentFonts />
      </head>
      <body className="min-h-screen">
        <Toaster />
        <OfflineBoundary />
        {children}
        <Script
          id="edge-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: documentPreferencesScript }}
        />
      </body>
    </html>
  );
}
