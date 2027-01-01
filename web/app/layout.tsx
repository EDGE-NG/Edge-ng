import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { appOrigin } from "@/lib/app-url";
import { DocumentFonts, documentPreferencesScript } from "./_components/document-preferences";
import OfflineBoundary from "./_components/offline-boundary";
import { Toaster } from "./_components/toaster";

export const metadata: Metadata = {
  // pins canonical and share links to one host (APP_URL)
  metadataBase: appOrigin(),
  title: "Edge – Follow the trading rules you set",
  description:
    "Write down your trading edge, show Edge what your rules look like on a chart, and check every setup against them before you trade.",
};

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
