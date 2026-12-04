import { describe, expect, it } from "vitest";
import { attemptTimeout, MIN_ATTEMPT_MS } from "./ai";

describe("attemptTimeout: one deadline shared by every AI attempt", () => {
  const now = 1_000_000;
  it("uses the per-attempt limit when there's no deadline", () => {
    expect(attemptTimeout(45_000, undefined, now)).toBe(45_000);
  });
  it("uses the per-attempt limit when plenty of time is left", () => {
    expect(attemptTimeout(45_000, now + 100_000, now)).toBe(45_000);
  });
  it("shrinks the last attempt to the time left", () => {
    expect(attemptTimeout(45_000, now + 10_000, now)).toBe(10_000);
  });
  it("starts no attempt when too little time is left", () => {
    expect(attemptTimeout(45_000, now + MIN_ATTEMPT_MS - 1, now)).toBe(0);
    expect(attemptTimeout(45_000, now - 5, now)).toBe(0);
  });
});
