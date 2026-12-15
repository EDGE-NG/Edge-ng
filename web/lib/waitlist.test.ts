import { describe, expect, it } from "vitest";
import { normaliseWaitlistEmail, normaliseWaitlistSource } from "./waitlist";

describe("normaliseWaitlistEmail", () => {
  it("trims and lower-cases a valid address", () => {
    expect(normaliseWaitlistEmail("  Trader@Example.COM ")).toBe("trader@example.com");
  });

  it("rejects missing, malformed and over-long addresses", () => {
    expect(normaliseWaitlistEmail(undefined)).toBeNull();
    expect(normaliseWaitlistEmail("")).toBeNull();
    expect(normaliseWaitlistEmail("not-an-email")).toBeNull();
    expect(normaliseWaitlistEmail("a b@example.com")).toBeNull();
    expect(normaliseWaitlistEmail(`${"a".repeat(250)}@x.co`)).toBeNull();
  });
});

describe("normaliseWaitlistSource", () => {
  it("keeps short tags like the social handles' ?ref= values", () => {
    expect(normaliseWaitlistSource("x")).toBe("x");
    expect(normaliseWaitlistSource("TikTok")).toBe("tiktok");
    expect(normaliseWaitlistSource("instagram_bio")).toBe("instagram_bio");
  });

  it("drops anything else instead of storing it", () => {
    expect(normaliseWaitlistSource(undefined)).toBeNull();
    expect(normaliseWaitlistSource("")).toBeNull();
    expect(normaliseWaitlistSource("<script>")).toBeNull();
    expect(normaliseWaitlistSource("a".repeat(33))).toBeNull();
  });
});
