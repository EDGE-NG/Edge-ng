import type { ReactNode } from "react";
import ThemedIcon from "./themed-icon";
import "./feedback.css";

type Tone = "success" | "info" | "warning" | "error";

export default function NoticeBanner({
  tone,
  children,
  action,
  onDismiss,
  className = "",
  id,
}: {
  tone: Tone;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
  id?: string;
}) {
  return (
    <div
      id={id}
      role={tone === "error" ? "alert" : "status"}
      data-tone={tone}
      className={`edge-notice ${className}`}
    >
      <ThemedIcon src={`/messages/${tone}`} size={18} />
      <div className="edge-notice-content">{children}</div>
      {action && <div className="edge-notice-actions">{action}</div>}
      {onDismiss && (
        <button type="button" className="edge-notice-dismiss" aria-label="Dismiss message" onClick={onDismiss}>
          <ThemedIcon src="/messages/close" size={14} />
        </button>
      )}
    </div>
  );
}
