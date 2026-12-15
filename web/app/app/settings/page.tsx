import type { Metadata } from "next";
import { Suspense } from "react";
import { isBillingPreviewEnabled } from "@/lib/billing-preview";
import { getPreview } from "../plans/billing-preview";
import SettingsView from "./settings-view";

export const metadata: Metadata = { title: "Settings – Edge" };

type SearchParams = { tab?: string | string[]; preview?: string | string[]; period?: string | string[] };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<p role="status" className="px-6 py-8 text-sm text-muted">Loading settings…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { tab, preview, period } = await searchParams;
  const connectionsPreviewOn = process.env.CONNECTIONS_PREVIEW === "1";
  return (
    <SettingsView
      showBilling={tab === "billing"}
      initialTab={connectionsPreviewOn && tab === "connections" ? "connections" : "profile"}
      connectionsPreviewOn={connectionsPreviewOn}
      billingPreviewOn={isBillingPreviewEnabled()}
      billingPreview={getPreview(preview)}
      billingPeriod={period === "yearly" ? "yearly" : "monthly"}
    />
  );
}
