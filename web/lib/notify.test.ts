import { describe, expect, it } from "vitest";
import { vapidSubject } from "./notify";

describe("vapidSubject: push services only accept https: or mailto:", () => {
  it("keeps a valid subject", () => {
    expect(vapidSubject("mailto:alerts@edge.ng", "http://localhost:3000")).toBe("mailto:alerts@edge.ng");
    expect(vapidSubject("https://edge.ng", "http://localhost:3000")).toBe("https://edge.ng");
  });
  it("falls back from http://localhost", () => {
    expect(vapidSubject("http://localhost:3000", "http://localhost:3000")).toBe("https://edge.ng");
    expect(vapidSubject("", "https://app.edge.ng")).toBe("https://app.edge.ng");
  });
});

// sendPush deletes a dead subscription when the push service answers 404 or
// 410, read from the error's `statusCode`. Guard that web-push (v4) still sets it.
describe("web-push errors carry the push service's status code", () => {
  it("WebPushError exposes statusCode", async () => {
    const { WebPushError } = await import("web-push");
    const err = new WebPushError("Gone", 410, {}, "", "https://push.example/abc");
    expect((err as { statusCode?: number }).statusCode).toBe(410);
  });
});
