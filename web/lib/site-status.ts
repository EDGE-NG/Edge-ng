export type SiteStatus = "available" | "maintenance" | "reachable";

const statusTimeoutMs = 8000;

export async function checkSiteStatus(signal?: AbortSignal): Promise<SiteStatus> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), statusTimeoutMs);
  let requestSignal = timeout.signal;
  const forwardAbort = () => timeout.abort();

  try {
    if (signal) {
      if (typeof AbortSignal.any === "function") {
        requestSignal = AbortSignal.any([signal, timeout.signal]);
      } else if (signal.aborted) {
        forwardAbort();
      } else {
        signal.addEventListener("abort", forwardAbort, { once: true });
      }
    }

    const response = await fetch("/api/site-status", { cache: "no-store", signal: requestSignal });
    // Even a proxy error or unexpected body proves that the browser can reach the server.
    if (response.ok || response.status === 503) {
      const data = await response.json().catch(() => null) as { status?: unknown } | null;
      if (response.ok && data?.status === "available") return "available";
      if (response.status === 503 && data?.status === "maintenance") return "maintenance";
    }
    return "reachable";
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}
