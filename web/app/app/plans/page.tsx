import type { Metadata } from "next";
import { Suspense } from "react";
import { getPreview } from "./billing-preview";
import PlansView from "./plans-view";

export const metadata: Metadata = { title: "Plans – Edge" };

type SearchParams = { preview?: string | string[]; period?: string | string[] };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<p role="status" className="px-6 py-8 text-sm text-muted">Loading plans…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { preview, period } = await searchParams;
  return <PlansView preview={getPreview(preview)} initialPeriod={period === "yearly" ? "yearly" : "monthly"} />;
}
