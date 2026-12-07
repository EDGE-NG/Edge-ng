import { describe, expect, it } from "vitest";
import { attemptTimeout, MIN_ATTEMPT_MS, modelsToTry } from "./ai";

describe("modelsToTry: a provider's fallback model after a busy answer", () => {
  it("tries the fallback model second", () => {
    expect(modelsToTry("gemini-3.8-flash", "gemini-3.5-flash-lite")).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
  });
  it("doesn't try the same model twice", () => {
    expect(modelsToTry("gemini-3.5-flash-lite", "gemini-3.5-flash-lite")).toEqual(["gemini-3.5-flash-lite"]);
  });
  it("has nothing to add when the provider has no fallback", () => {
    expect(modelsToTry("qwen/qwen3.8-27b", undefined)).toEqual(["qwen/qwen3.8-27b"]);
    expect(modelsToTry("qwen/qwen3.8-27b", "")).toEqual(["qwen/qwen3.8-27b"]);
  });
});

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
