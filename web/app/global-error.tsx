"use client";

import { useLayoutEffect } from "react";
import {
  DocumentFonts,
  documentPreferencesScript,
  restoreDocumentPreferences,
} from "./_components/document-preferences";
import SystemError, { type SystemErrorProps } from "./_components/system-error";
import "./globals.css";

export default function GlobalError(props: SystemErrorProps) {
  // Inline scripts run on document load. React-mounted fallbacks use a layout effect.
  useLayoutEffect(restoreDocumentPreferences, []);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <title>Something went wrong – Edge</title>
        <script id="edge-global-preferences" dangerouslySetInnerHTML={{ __html: documentPreferencesScript }} />
        <DocumentFonts />
      </head>
      <body>
        <SystemError {...props} />
      </body>
    </html>
  );
}
