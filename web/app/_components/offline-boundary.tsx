"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { checkSiteStatus } from "@/lib/site-status";
import { messages } from "@/lib/messages";
import SystemPage from "./system-page";
import ThemedIcon from "./themed-icon";
import { toast } from "./toaster";

const retrySeconds = 12;

export default function OfflineBoundary() {
  const [offline, setOffline] = useState(false);

  // Prime the small screen assets while the current document can reach Edge.
  preload("/system/glow.svg", { as: "image" });
  for (const name of ["wifi-off", "loader", "refresh"]) {
    preload(`/system/${name}-dark.svg`, { as: "image" });
    preload(`/system/${name}-light.svg`, { as: "image" });
  }

  useEffect(() => {
    const showOffline = () => setOffline(true);
    window.addEventListener("offline", showOffline);
    if (!navigator.onLine) showOffline();
    return () => window.removeEventListener("offline", showOffline);
  }, []);

  const dismiss = useCallback(() => setOffline(false), []);
  const connected = useCallback(() => {
    setOffline(false);
    toast.success(messages.connectionRestored, { id: "network-status" });
  }, []);

  return offline ? <OfflineScreen onConnected={connected} onDismiss={dismiss} /> : null;
}

function OfflineScreen({ onConnected, onDismiss }: { onConnected: () => void; onDismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<AbortController | null>(null);
  const nextAttempt = useRef(0);
  const [seconds, setSeconds] = useState(retrySeconds);
  const [checking, setChecking] = useState(false);

  const retry = useCallback(async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setChecking(true);
    try {
      const status = await checkSiteStatus(controller.signal);
      if (controller.signal.aborted) return;
      if (!navigator.onLine) throw new Error("Browser is offline");
      if (status === "maintenance") {
        // Request a fresh document so a prefetched app route cannot hide maintenance.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/maintenance");
        return;
      }
      if (status === "available") onConnected();
      else onDismiss();
    } catch {
      if (!controller.signal.aborted) {
        nextAttempt.current = Date.now() + retrySeconds * 1000;
        setSeconds(retrySeconds);
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setChecking(false);
      }
    }
  }, [onConnected, onDismiss]);

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element?.showModal();
    nextAttempt.current = Date.now() + retrySeconds * 1000;
    const interval = window.setInterval(() => {
      if (pending.current) return;
      const remaining = Math.max(0, Math.ceil((nextAttempt.current - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) void retry();
    }, 250);
    const onOnline = () => void retry();
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      pending.current?.abort();
      pending.current = null;
      element?.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [retry]);

  return (
    <dialog
      ref={dialog}
      className="system-offline-dialog"
      aria-label="You are offline"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      <SystemPage
        embedded
        title="You are offline"
        description="Edge cannot reach the internet. What you have typed stays on this page, and Edge keeps trying to reconnect."
        emblem={<div className="system-page-alert system-page-offline-icon"><ThemedIcon src="/system/wifi-off" size={28} /></div>}
        reference={
          <p className="system-page-status">
            <ThemedIcon src="/system/loader" size={16} />
            {checking ? "Checking connection…" : `Trying again in ${seconds} ${seconds === 1 ? "second" : "seconds"}`}
          </p>
        }
        fullWidthAction
      >
        <button type="button" className="btn system-page-button system-page-primary" disabled={checking} onClick={retry}>
          <ThemedIcon src="/system/refresh" size={18} />
          Try again now
        </button>
        <button type="button" className="btn system-page-button" onClick={onDismiss}>
          Back to page
        </button>
      </SystemPage>
    </dialog>
  );
}
