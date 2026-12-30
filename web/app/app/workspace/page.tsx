import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  isWorkspaceOrderPreviewEnabled,
  WORKSPACE_ORDER_PREVIEW_PATH,
} from "@/lib/workspace-order-preview";
import Workspace from "./workspace";

export const metadata: Metadata = { title: "Trade workspace – Edge" };

export default function Page() {
  return (
    <Workspace previewAction={<Suspense><OrderPreviewLink /></Suspense>} />
  );
}

async function OrderPreviewLink() {
  await connection();
  if (!isWorkspaceOrderPreviewEnabled()) return null;
  return (
    <Link href={WORKSPACE_ORDER_PREVIEW_PATH} className="btn btn-sm border border-line">
      Order preview
    </Link>
  );
}
