import { afterEach, describe, expect, it, vi } from "vitest";
import { checkSiteStatus } from "./site-status";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("site status", () => {
  it.each([
    [200, '{"status":"available"}', "available"],
    [503, '{"status":"maintenance"}', "maintenance"],
    [502, "<html>Bad gateway</html>", "reachable"],
    [503, "<html>Service unavailable</html>", "reachable"],
    [200, "<html>Unexpected page</html>", "reachable"],
  ])("handles HTTP %s with body %s", async (status, body, expected) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));
    await expect(checkSiteStatus(new AbortController().signal)).resolves.toBe(expected);
  });

  function withoutNativeSignalComposition() {
    vi.stubGlobal("AbortSignal", {});
    vi.stubGlobal("fetch", vi.fn((_url: string, { signal }: RequestInit) => new Promise<Response>((_, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
    })));
  }

  it("forwards the caller abort without AbortSignal.any or AbortSignal.timeout", async () => {
    withoutNativeSignalComposition();
    const caller = new AbortController();
    const request = checkSiteStatus(caller.signal);
    caller.abort();
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    await expect(checkSiteStatus(caller.signal)).rejects.toMatchObject({ name: "AbortError" });
  });

  it("times out and cleans up without AbortSignal.any or AbortSignal.timeout", async () => {
    vi.useFakeTimers();
    withoutNativeSignalComposition();
    const caller = new AbortController();
    const request = checkSiteStatus(caller.signal);
    const rejection = expect(request).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(8000);
    await rejection;
    expect(vi.getTimerCount()).toBe(0);
  });
});
