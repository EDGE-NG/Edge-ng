import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { isWorkspaceOrderPreviewEnabled } from "@/lib/workspace-order-preview";
import OrderPreview from "./order-preview";

export const metadata: Metadata = {
  title: "Workspace order preview – Edge",
  robots: { index: false },
};

export default function Page() {
  return (
    <Suspense>
      <PreviewContent />
    </Suspense>
  );
}

async function PreviewContent() {
  await connection();
  if (!isWorkspaceOrderPreviewEnabled()) notFound();
  return <OrderPreview />;
}
