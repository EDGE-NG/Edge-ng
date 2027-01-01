import { describe, expect, it } from "vitest";
import { chooseTheme, parseTheme, resolveTheme } from "./theme";

describe("chooseTheme: this browser's choice wins, the profile only fills the gap", () => {
  it("stored light beats profile dark", () => expect(chooseTheme("light", "dark")).toBe("light"));
  it("stored dark beats profile light", () => expect(chooseTheme("dark", "light")).toBe("dark"));
  it("stored system beats profile light", () => expect(chooseTheme("system", "light")).toBe("system"));
  it("no stored choice takes the profile value", () => {
    expect(chooseTheme(null, "light")).toBe("light");
    expect(chooseTheme(null, "system")).toBe("system");
  });
  it("neither gives dark", () => {
    expect(chooseTheme(null, null)).toBe("dark");
    expect(chooseTheme(null, undefined)).toBe("dark");
  });
  it("ignores values that aren't themes", () => {
    expect(chooseTheme("blue", "light")).toBe("light");
    expect(chooseTheme(null, "")).toBe("dark");
    expect(chooseTheme(undefined, 42)).toBe("dark");
  });
});

describe("resolveTheme: system follows the computer", () => {
  it("system on a light computer is light", () => expect(resolveTheme("system", true)).toBe("light"));
  it("system on a dark computer is dark", () => expect(resolveTheme("system", false)).toBe("dark"));
  it("light and dark ignore the computer", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
  });
});

describe("parseTheme", () => {
  it("accepts the three themes only", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBe("system");
    expect(parseTheme("Light")).toBeNull();
    expect(parseTheme(null)).toBeNull();
  });
});
