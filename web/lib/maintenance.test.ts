import { afterEach, describe, expect, it, vi } from "vitest";
import { maintenanceHeaders } from "./maintenance";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("maintenance response headers", () => {
  it("uses a valid future estimate as an HTTP date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T10:00:00Z"));
    vi.stubEnv("EDGE_MAINTENANCE_UNTIL", "2026-12-04T12:30:00+01:00");
    expect(maintenanceHeaders()).toEqual({
      "Cache-Control": "no-store",
      "Retry-After": "Fri, 04 Dec 2026 11:30:00 GMT",
    });
  });

  it.each(["", "invalid", "2026-12-03T10:00:00Z"])("uses a retry delay for estimate %j", (estimate) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T10:00:00Z"));
    vi.stubEnv("EDGE_MAINTENANCE_UNTIL", estimate);
    expect(maintenanceHeaders()["Retry-After"]).toBe("300");
  });
});
