import type { Metadata } from "next";
import Link from "next/link";
import GoBackButton from "./_components/go-back-button";
import SystemPage from "./_components/system-page";

export const metadata: Metadata = { title: "Page not found – Edge" };

export default function NotFound() {
  return (
    <SystemPage
      title="We could not find that page"
      description="The link may be old, the address may be incorrect, or the page may have moved."
      emblem={<div className="system-page-number" aria-hidden="true">404</div>}
    >
      <GoBackButton />
      <Link href="/app" className="btn system-page-button system-page-primary">Go to dashboard</Link>
    </SystemPage>
  );
}
