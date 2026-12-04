import { describe, expect, it } from "vitest";
import {
  findFirstEnabledIndex,
  findInitialActiveIndex,
  findLastEnabledIndex,
  findNextEnabledIndex,
} from "./dropdown";

const OPTIONS = [
  { value: "a", disabled: true },
  { value: "b" },
  { value: "c", disabled: true },
  { value: "d" },
  { value: "e", disabled: true },
];

describe("Dropdown keyboard navigation helpers", () => {
  it("finds first and last enabled indices skipping disabled options", () => {
    expect(findFirstEnabledIndex(OPTIONS)).toBe(1);
    expect(findLastEnabledIndex(OPTIONS)).toBe(3);
    expect(findFirstEnabledIndex([{ value: "x", disabled: true }])).toBe(-1);
  });

  it("opens on the currently selected enabled option or falls back to first enabled", () => {
    expect(findInitialActiveIndex(OPTIONS, "d")).toBe(3);
    expect(findInitialActiveIndex(OPTIONS, "c")).toBe(1);
    expect(findInitialActiveIndex(OPTIONS, "missing")).toBe(1);
  });

  it("moves forward and backward skipping disabled options", () => {
    expect(findNextEnabledIndex(OPTIONS, 1, 1)).toBe(3);
    expect(findNextEnabledIndex(OPTIONS, 3, 1)).toBe(1);
    expect(findNextEnabledIndex(OPTIONS, 3, -1)).toBe(1);
    expect(findNextEnabledIndex(OPTIONS, 1, -1)).toBe(3);
  });
});
