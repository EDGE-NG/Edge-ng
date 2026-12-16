import { describe, expect, it } from "vitest";
import { mostBrokenRule, overriddenRules } from "./journal-stats";

const ema = { itemKey: "r1", text: "Price above the 200 EMA" };
const london = { itemKey: "r2", text: "Only trade in the London session" };
const risk = { itemKey: "r3", text: "Risk 1% per trade" };

describe("overriddenRules", () => {
  it("reads the shape the override route stores: failing first, then missing", () => {
    expect(
      overriddenRules({ failing: [ema], missing: [london], ticket: ["Risk is above your 1% limit"] })
    ).toEqual([ema, london]);
  });

  it("reads a plain array too", () => {
    expect(overriddenRules([ema, risk])).toEqual([ema, risk]);
  });

  it("drops duplicates and anything that isn't a rule", () => {
    expect(overriddenRules({ failing: [ema, null, "x", { text: "no key" }], missing: [ema] })).toEqual([ema]);
  });

  it("returns an empty list for empty or unexpected values", () => {
    expect(overriddenRules(null)).toEqual([]);
    expect(overriddenRules({})).toEqual([]);
    expect(overriddenRules("failing")).toEqual([]);
  });
});

describe("mostBrokenRule (B4)", () => {
  it("returns null when nothing was overridden", () => {
    expect(mostBrokenRule([])).toBeNull();
    expect(mostBrokenRule([null, undefined, []])).toBeNull();
  });

  it("picks the rule named in the most overrides", () => {
    expect(mostBrokenRule([[ema], [london, ema], [london], [ema, risk]])).toEqual({
      itemKey: "r1",
      text: "Price above the 200 EMA",
      count: 3,
    });
  });

  it("breaks a tie with the rule overridden most recently (newest first)", () => {
    expect(mostBrokenRule([[london], [ema], [ema, london]])?.itemKey).toBe("r2");
  });

  it("matches a reworded rule by its key and shows the newest wording", () => {
    const reworded = { itemKey: "r1", text: "Price must be above the 200 EMA" };
    expect(mostBrokenRule([[reworded], [ema], [london]])).toEqual({
      itemKey: "r1",
      text: "Price must be above the 200 EMA",
      count: 2,
    });
  });

  it("counts a rule once per override even if listed twice", () => {
    expect(mostBrokenRule([[ema, ema], [london], [london]])?.itemKey).toBe("r2");
  });
});
