"use client";

import { useEffect } from "react";
import SystemError, { type SystemErrorProps } from "./_components/system-error";
import { applyTheme, getStoredTheme } from "./_components/theme-toggle";
import "./globals.css";

export default function GlobalError(props: SystemErrorProps) {
  useEffect(() => {
    applyTheme(getStoredTheme());
  }, []);

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <title>Something went wrong – Edge</title>
        <SystemError {...props} />
      </body>
    </html>
  );
}
