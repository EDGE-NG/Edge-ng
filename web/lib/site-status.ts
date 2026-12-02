export type SiteStatus = "available" | "maintenance";

export async function checkSiteStatus(signal?: AbortSignal): Promise<SiteStatus> {
  const timeout = AbortSignal.timeout(4000);
  const response = await fetch("/api/site-status", {
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const data: { status?: unknown } = await response.json();
  if (response.ok && data.status === "available") return "available";
  if (response.status === 503 && data.status === "maintenance") return "maintenance";
  throw new Error("Edge status unavailable");
}
