"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import SystemPage from "./system-page";

export type SystemErrorProps = {
  error: unknown;
  retry: () => void;
};

function ErrorIcon({ name, size }: { name: "alert" | "copy" | "refresh"; size: number }) {
  return (
    <>
      <Image className="system-icon-dark" src={`/system/${name}-dark.svg`} width={size} height={size} alt="" />
      <Image className="system-icon-light" src={`/system/${name}-light.svg`} width={size} height={size} alt="" />
    </>
  );
}

export default function SystemError({ error, retry }: SystemErrorProps) {
  const pathname = usePathname();
  const dashboardFailed = pathname === "/app" || pathname === "/app/";
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string"
    ? error.digest
    : undefined;
  const reference = digest ? `ED-${digest}` : undefined;
  const [copy, setCopy] = useState<{ reference: string; message: string }>();
  const [retrying, startRetry] = useTransition();

  const copyMessage = copy && copy.reference === reference ? copy.message : "";

  async function copyReference() {
    if (!reference) return;
    try {
      await navigator.clipboard.writeText(reference);
      setCopy({ reference, message: "Reference copied" });
    } catch {
      setCopy({ reference, message: "Select the reference code to copy it." });
    }
  }

  return (
    <SystemPage
      title="Something went wrong"
      description={reference
        ? "We could not load this page. If the problem continues, share the reference code when you report it."
        : "We could not load this page. Try again in a moment."}
      emblem={<div className="system-page-alert"><ErrorIcon name="alert" size={28} /></div>}
      reference={reference && (
        <div className="system-page-reference-group">
          <div className="system-page-reference">
            <span>Reference <code>{reference}</code></span>
            <button type="button" aria-label={`Reference ${reference}, copy`} onClick={copyReference}>
              <ErrorIcon name="copy" size={14} />
            </button>
          </div>
          <p className="system-page-reference-status" role="status">{copyMessage}</p>
        </div>
      )}
    >
      <a href={dashboardFailed ? "/" : "/app"} className="btn system-page-button">
        {dashboardFailed ? "Go to home page" : "Go to dashboard"}
      </a>
      <button
        type="button"
        className="btn system-page-button system-page-primary"
        onClick={() => startRetry(retry)}
        disabled={retrying}
      >
        <ErrorIcon name="refresh" size={18} />
        {retrying ? "Trying again…" : "Try again"}
      </button>
    </SystemPage>
  );
}
