import { describe, expect, it } from "vitest";

import {
  BILL_REPEATS,
  cadenceOf,
  defaultSecondDay,
  isDayOfMonth,
  repeatOf,
} from "@/lib/bills/bill-repeat";

describe("defaultSecondDay (#1291)", () => {
  it.each([
    ["2027-01-01", 15],
    ["2027-01-14", 28],
    ["2027-01-15", 1],
    ["2027-01-31", 17],
  ])("pairs %s with day %i", (firstDue, second) => {
    expect(defaultSecondDay(firstDue)).toBe(second);
  });
});

describe("repeatOf (#1291)", () => {
  it.each(BILL_REPEATS)("reads back %s from its cadence", (repeat) => {
    expect(repeatOf(cadenceOf(repeat, "2027-01-01", 15))).toBe(repeat);
  });

  it("has no choice for every 3 weeks", () => {
    expect(
      repeatOf({ anchorOn: "2027-01-01", every: 3, unit: "week" }),
    ).toBeUndefined();
  });

  it("has no choice for every 2 months", () => {
    expect(
      repeatOf({ anchorOn: "2027-01-01", every: 2, unit: "month" }),
    ).toBeUndefined();
  });
});

describe("isDayOfMonth (#1291)", () => {
  it.each([1, 31])("takes day %i", (day) => {
    expect(isDayOfMonth(day)).toBe(true);
  });

  it.each([0, 32, 1.5])("refuses %d", (day) => {
    expect(isDayOfMonth(day)).toBe(false);
  });
});
