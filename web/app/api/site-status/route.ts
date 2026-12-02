import { connection } from "next/server";
import { isMaintenanceEnabled } from "@/lib/maintenance";

export async function GET() {
  await connection();
  const maintenance = isMaintenanceEnabled();
  return Response.json(
    { status: maintenance ? "maintenance" : "available" },
    { status: maintenance ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
