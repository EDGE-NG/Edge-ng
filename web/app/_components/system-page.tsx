import type { ReactNode } from "react";
import "./system-page.css";

export default function SystemPage({
  title,
  description,
  emblem,
  reference,
  children,
}: {
  title: string;
  description: string;
  emblem: ReactNode;
  reference?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="system-page">
      <div className="system-page-logo">
        <span className="system-page-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        Edge
      </div>
      <section className="system-page-card" aria-labelledby="system-page-title">
        {emblem}
        <h1 id="system-page-title">{title}</h1>
        <p className="system-page-description">{description}</p>
        {reference}
        <div className="system-page-actions">{children}</div>
      </section>
    </main>
  );
}
