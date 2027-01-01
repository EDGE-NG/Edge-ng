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
  // Same markup and stylesheet as SystemPage (app/_components/system-page.tsx), so
  // this screen and the error, 404 and offline screens can't drift apart.
  return new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Maintenance – Edge</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="/system/maintenance.css">
  <link rel="stylesheet" href="/system/system-page.css">
  <script>${documentPreferencesScript}</script>
</head>
<body>
  <main class="system-page">
    <div class="system-page-logo">${edgeMarkSvg("system-page-mark", "maintenance-edge-mark-")} Edge</div>
    <section class="system-page-card" aria-labelledby="maintenance-title">
      <div class="system-page-alert system-page-maintenance-icon" aria-hidden="true">
        <img class="system-icon-dark" src="/system/wrench-dark.svg" alt="" width="28" height="28">
        <img class="system-icon-light" src="/system/wrench-light.svg" alt="" width="28" height="28">
      </div>
      <h1 class="system-page-title" id="maintenance-title">Edge is being updated</h1>
      <p class="system-page-description">${description}</p>
      <form class="system-page-actions system-page-actions-wide" method="get" onsubmit="window.location.reload(); return false;">
        <button type="submit" class="btn system-page-button">Check status</button>
      </form>
      <p class="system-page-status">Last checked at ${timeFormat.format(now)} WAT</p>
    </section>
  </main>
</body>
</html>`, {
    status: 503,
    headers: { ...maintenanceHeaders(), "Content-Type": "text/html; charset=utf-8" },
  });
}
