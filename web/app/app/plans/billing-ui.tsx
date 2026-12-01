"use client";

import Image from "next/image";
import { useEffect, useId, useRef, type ReactNode } from "react";
import "./billing.css";

const iconSizes = {
  back: 16, cancel: 24, card: 20, change: 16, charge: 16, check: 16, chevron: 18,
  close: 16, download: 16, failed: 14, failure: 18, "field-card": 18, info: 16,
  paid: 14, success: 18, upgrade: 24, warning: 18,
} as const;

export function BillingIcon({ name }: { name: keyof typeof iconSizes }) {
  const size = iconSizes[name];
  return (
    <span className="edge-billing-icon" aria-hidden="true">
      <Image className="edge-billing-dark-icon" src={`/billing/${name}-dark.svg`} alt="" width={size} height={size} />
      <Image className="edge-billing-light-icon" src={`/billing/${name}-light.svg`} alt="" width={size} height={size} />
    </span>
  );
}

export function BillingDialog({
  title, description, icon, wide, children, onClose,
}: {
  title: string;
  description: string;
  icon?: "upgrade" | "cancel";
  wide?: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`edge-billing-theme edge-billing-dialog ${wide ? "edge-billing-dialog-wide" : ""}`}
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="edge-billing-dialog-body">
        <button type="button" className="edge-billing-close" aria-label="Close dialog" onClick={onClose}>
          <BillingIcon name="close" />
        </button>
        {icon && <div className={`edge-billing-icon-tile ${icon === "upgrade" ? "edge-billing-positive" : ""}`}><BillingIcon name={icon} /></div>}
        <header>
          <h2 id={headingId}>{title}</h2>
          <p id={descriptionId}>{description}</p>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function BillingStatus({ failed, children }: { failed?: boolean; children: ReactNode }) {
  return (
    <span className={`edge-billing-pill ${failed ? "edge-billing-negative" : "edge-billing-positive"}`}>
      <BillingIcon name={failed ? "failed" : "paid"} />
      {children}
    </span>
  );
}
