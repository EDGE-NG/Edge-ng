import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { maintenanceEstimate } from "@/lib/maintenance";
import MaintenanceScreen from "./maintenance-screen";

export const metadata: Metadata = {
  title: "Maintenance – Edge",
  robots: { index: false },
};

export default function MaintenancePage() {
  return (
    <Suspense fallback={<MaintenanceScreen estimate={null} checkedAt={null} />}>
      <MaintenanceContent />
    </Suspense>
  );
}

async function MaintenanceContent() {
  await connection();
  return <MaintenanceScreen estimate={maintenanceEstimate()} checkedAt={new Date().toISOString()} />;
}
