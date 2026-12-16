import { useId, type ReactNode } from "react";
import "./system-page.css";

export default function SystemPage({
  title,
  description,
  emblem,
  reference,
  footer,
  fullWidthAction = false,
  embedded = false,
  children,
}: {
  title: string;
  description: string;
  emblem: ReactNode;
  reference?: ReactNode;
  footer?: ReactNode;
  fullWidthAction?: boolean;
  embedded?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const Root = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";
  return (
    <Root className="system-page">
      <div className="system-page-logo">
        <span className="system-page-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        Edge
      </div>
      <section className="system-page-card" aria-labelledby={titleId}>
        {emblem}
        <Heading className="system-page-title" id={titleId}>{title}</Heading>
        <p className="system-page-description">{description}</p>
        {reference}
        <div className={`system-page-actions${fullWidthAction ? " system-page-actions-wide" : ""}`}>{children}</div>
        {footer}
      </section>
    </Root>
  );
}
