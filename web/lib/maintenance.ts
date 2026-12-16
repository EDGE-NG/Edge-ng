export function isMaintenanceEnabled() {
  return process.env.EDGE_MAINTENANCE === "1";
}

export function maintenanceEstimate() {
  const configured = process.env.EDGE_MAINTENANCE_UNTIL;
  if (!configured) return null;
  const estimate = new Date(configured);
  if (Number.isNaN(estimate.getTime()) || estimate.getTime() <= Date.now()) return null;
  return estimate.toISOString();
}

export function maintenanceHeaders() {
  const estimate = maintenanceEstimate();
  return {
    "Cache-Control": "no-store",
    "Retry-After": estimate ? new Date(estimate).toUTCString() : "300",
  };
}
