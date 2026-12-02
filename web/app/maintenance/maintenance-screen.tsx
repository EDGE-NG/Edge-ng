"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkSiteStatus } from "@/lib/site-status";
import SystemPage from "../_components/system-page";
import ThemedIcon from "../_components/themed-icon";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium" });

export default function MaintenanceScreen({ estimate, checkedAt }: { estimate: string | null; checkedAt: string | null }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState("");
  const lastChecked = checkedAt ? `Last checked at ${timeFormat.format(new Date(checkedAt))} WAT` : "";
  const returnDate = estimate && dateFormat.format(new Date(estimate));
  const returnDay = returnDate && checkedAt && returnDate !== dateFormat.format(new Date(checkedAt))
    ? ` on ${returnDate}`
    : "";

  async function checkStatus() {
    setChecking(true);
    try {
      const status = await checkSiteStatus();
      if (status === "available") {
        if (window.location.pathname === "/maintenance") router.replace("/");
        else window.location.reload();
        return;
      }
      setResult(`Last checked at ${timeFormat.format(new Date())} WAT`);
    } catch {
      setResult("We could not check the status. Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <SystemPage
      title="Edge is being updated"
      description={estimate
        ? `We expect to be back at about ${timeFormat.format(new Date(estimate))} West Africa Time${returnDay}.`
        : "Maintenance is in progress. Check the status to see when Edge is back."}
      emblem={<div className="system-page-alert system-page-maintenance-icon"><ThemedIcon src="/system/wrench" size={28} /></div>}
      footer={<p className="system-page-status" role="status">{result || lastChecked}</p>}
      fullWidthAction
    >
      <button type="button" className="btn system-page-button" disabled={checking} onClick={checkStatus}>
        {checking ? "Checking status…" : "Check status"}
      </button>
    </SystemPage>
  );
}
