import { describe, expect, it } from "vitest";

import { billWindow, isInBillWindow } from "@/lib/reconciliation/bill-window";

describe("billWindow", () => {
  it.each([
    ["mid-month", "2027-01-15", "2027-02-14"],
    ["on the 1st, through the month's end", "2027-01-01", "2027-01-31"],
    ["on the 2nd", "2027-01-02", "2027-02-01"],
    ["on the 28th before a 28-day month", "2027-01-28", "2027-02-27"],
    ["on the 29th before a 28-day month", "2027-01-29", "2027-02-28"],
    ["on the 31st before a 28-day month", "2027-01-31", "2027-02-28"],
    ["on the 30th before a leap February", "2028-01-30", "2028-02-29"],
    ["on the 29th before a leap February", "2028-01-29", "2028-02-28"],
    ["on the 31st before a 30-day month", "2027-03-31", "2027-04-30"],
    ["on the 30th before a 31-day month", "2027-04-30", "2027-05-29"],
    ["across a year's end", "2026-12-29", "2027-01-28"],
  ])("entered %s", (_name, enteredOn, to) => {
    expect(billWindow(enteredOn)).toEqual({ from: enteredOn, to });
  });
});

describe("isInBillWindow", () => {
  const window = billWindow("2027-01-15");

  it.each([
    ["the day before it", "2027-01-14", false],
    ["its first day", "2027-01-15", true],
    ["its last day", "2027-02-14", true],
    ["the day after it", "2027-02-15", false],
  ])("%s", (_name, day, expected) => {
    expect(isInBillWindow(window, day)).toBe(expected);
  });
});
