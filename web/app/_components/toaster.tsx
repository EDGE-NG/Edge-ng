"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Toaster as SonnerToaster, toast } from "sonner";
import { messages } from "@/lib/messages";
import ThemedIcon from "./themed-icon";
import "./feedback.css";

export function Toaster() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    function updateTheme() {
      const t = document.documentElement.getAttribute("data-theme");
      setTheme(t === "light" ? "light" : "dark");
    }
    updateTheme();

    const observer = new MutationObserver(() => updateTheme());
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    window.addEventListener("edge:theme-changed", updateTheme);
    return () => {
      observer.disconnect();
      window.removeEventListener("edge:theme-changed", updateTheme);
    };
  }, []);

  // one-off notices passed in the URL by a server redirect, e.g. after Google
  // sign-in cancels a scheduled account deletion (/auth/callback)
  useEffect(() => {
    const url = new URL(window.location.href);
    const notice = url.searchParams.get("notice");
    if (notice === "deletion_cancelled") {
      toast.success(messages.deletionCancelled);
    }
    if (notice) {
      url.searchParams.delete("notice");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, []);

  return (
    <SonnerToaster
      position="bottom-center"
      theme={theme}
      closeButton
      style={{ "--width": "560px" } as CSSProperties}
      gap={10}
      duration={4500}
      icons={{
        success: <ThemedIcon src="/messages/success" size={18} />,
        info: <ThemedIcon src="/messages/info" size={18} />,
        warning: <ThemedIcon src="/messages/warning" size={18} />,
        error: <ThemedIcon src="/messages/error" size={18} />,
        close: <ThemedIcon src="/messages/close" size={14} />,
      }}
      toastOptions={{ className: "edge-toast", closeButtonAriaLabel: "Dismiss message" }}
    />
  );
}

export { toast };
