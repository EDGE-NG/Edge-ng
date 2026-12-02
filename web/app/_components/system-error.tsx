"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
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
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string"
    ? error.digest
    : undefined;
  const [clientReference, setClientReference] = useState<{ error: unknown; code: string }>();
  const [copy, setCopy] = useState<{ reference: string; message: string }>();
  const [retrying, startRetry] = useTransition();
  const reference = digest ? `ED-${digest}` : clientReference?.error === error ? clientReference?.code : undefined;

  useEffect(() => {
    if (digest) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const bytes = crypto.getRandomValues(new Uint8Array(4));
      const code = `ED-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
      console.error(`[Edge reference ${code}]`, error);
      setClientReference({ error, code });
    });
    return () => { active = false; };
  }, [digest, error]);

  const copyMessage = copy && copy.reference === reference ? copy.message : "";

  async function copyReference() {
    if (!reference) return;
    try {
      await navigator.clipboard.writeText(reference);
      setCopy({ reference, message: "Reference copied" });
    } catch {
      setCopy({ reference, message: "Select the code to copy it" });
    }
  }

  return (
    <SystemPage
      title="Something went wrong"
      description="We could not load this page. If the problem continues, share the reference code when you report it."
      emblem={<div className="system-page-alert"><ErrorIcon name="alert" size={28} /></div>}
      reference={
        <button
          type="button"
          className="system-page-reference"
          disabled={!reference}
          aria-label={reference ? `Copy reference code ${reference}` : "Preparing reference code"}
          onClick={copyReference}
        >
          <span>{copyMessage || "Reference"}{"\u00a0\u00a0"}{reference}</span>
          <ErrorIcon name="copy" size={14} />
        </button>
      }
    >
      <span className="sr-only" role="status">{copyMessage}</span>
      <a href="/app" className="btn system-page-button">Go to dashboard</a>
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
