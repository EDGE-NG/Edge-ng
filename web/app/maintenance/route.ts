import { connection } from "next/server";
import { isMaintenanceEnabled, maintenanceEstimate, maintenanceHeaders } from "@/lib/maintenance";
import { edgeMarkSvg } from "../_components/edge-mark";
import { documentPreferencesScript } from "../_components/document-preferences";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  dateStyle: "medium",
});

export async function GET(request: Request) {
  await connection();
  if (!isMaintenanceEnabled()) return Response.redirect(new URL("/", request.url));

  const now = new Date();
  const estimate = maintenanceEstimate();
  const returnAt = estimate ? new Date(estimate) : null;
  const returnDate = returnAt && dateFormat.format(returnAt);
  const returnDay = returnDate && returnDate !== dateFormat.format(now) ? ` on ${returnDate}` : "";
  const description = returnAt
    ? `We expect to be back at about ${timeFormat.format(returnAt)} West Africa Time${returnDay}.`
    : "Maintenance is in progress. Check the status to see when Edge is back.";

  // The route owns the response status. App Router document rewrites do not preserve it.
  return new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Maintenance – Edge</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="/system/maintenance.css">
  <script>${documentPreferencesScript}</script>
</head>
<body>
  <main>
    <div class="maintenance-logo">${edgeMarkSvg("maintenance-mark", "maintenance-edge-mark-")} Edge</div>
    <section aria-labelledby="maintenance-title" class="maintenance-card">
      <div class="maintenance-icon" aria-hidden="true">
        <img class="maintenance-icon-dark" src="/system/wrench-dark.svg" alt="" width="28" height="28">
        <img class="maintenance-icon-light" src="/system/wrench-light.svg" alt="" width="28" height="28">
      </div>
      <h1 id="maintenance-title">Edge is being updated</h1>
      <p>${description}</p>
      <form method="get" onsubmit="window.location.reload(); return false;">
        <button type="submit">Check status</button>
      </form>
      <p class="maintenance-status">Last checked at ${timeFormat.format(now)} WAT</p>
    </section>
  </main>
</body>
</html>`, {
    status: 503,
    headers: { ...maintenanceHeaders(), "Content-Type": "text/html; charset=utf-8" },
  });
}
