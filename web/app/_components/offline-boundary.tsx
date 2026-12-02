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

  const connected = useCallback(() => {
    setOffline(false);
    toast.success(messages.connectionRestored, { id: "network-status" });
  }, []);

  return offline ? <OfflineScreen onConnected={connected} /> : null;
}

function OfflineScreen({ onConnected }: { onConnected: () => void }) {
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
      await checkSiteStatus(controller.signal);
      if (!controller.signal.aborted) {
        dialog.current?.close();
        onConnected();
      }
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
  }, [onConnected]);

  useEffect(() => {
    const element = dialog.current;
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
    };
  }, [retry]);

  return (
    <dialog
      ref={dialog}
      className="system-offline-dialog"
      aria-label="You are offline"
      onCancel={(event) => event.preventDefault()}
    >
      <SystemPage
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
      </SystemPage>
    </dialog>
  );
}
