import { connection } from "next/server";
import { isMaintenanceEnabled, maintenanceHeaders } from "@/lib/maintenance";

export async function GET() {
  await connection();
  const maintenance = isMaintenanceEnabled();
  return Response.json(
    { status: maintenance ? "maintenance" : "available" },
    { status: maintenance ? 503 : 200, headers: maintenance ? maintenanceHeaders() : { "Cache-Control": "no-store" } },
  );
}
