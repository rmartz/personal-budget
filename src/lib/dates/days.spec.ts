import { describe, expect, it } from "vitest";

import {
  calendarDayFromNumber,
  calendarDayInIsoMonth,
  calendarDayNumber,
  calendarDayOfMonth,
  daysInIsoMonth,
} from "@/lib/dates";

describe("calendarDayNumber", () => {
  it("is 0 on 1970-01-01", () => {
    expect(calendarDayNumber("1970-01-01")).toBe(0);
  });

  it("counts a leap day", () => {
    expect(
      calendarDayNumber("2028-03-01") - calendarDayNumber("2028-02-28"),
    ).toBe(2);
  });
});

describe("calendarDayFromNumber", () => {
  it("reverses calendarDayNumber", () => {
    expect(calendarDayFromNumber(calendarDayNumber("2399-12-31"))).toBe(
      "2399-12-31",
    );
  });
});

describe("calendarDayOfMonth", () => {
  it("reads the day of the month", () => {
    expect(calendarDayOfMonth("2027-03-09")).toBe(9);
  });
});

describe("daysInIsoMonth", () => {
  it.each([
    ["2027-02", 28],
    ["2028-02", 29],
    ["2100-02", 28],
    ["2400-02", 29],
    ["2027-04", 30],
    ["2027-12", 31],
  ])("%s has %i days", (month, days) => {
    expect(daysInIsoMonth(month)).toBe(days);
  });
});

describe("calendarDayInIsoMonth", () => {
  it("keeps a day the month has", () => {
    expect(calendarDayInIsoMonth("2027-04", 7)).toBe("2027-04-07");
  });

  it("moves the 31st to a 30-day month's end", () => {
    expect(calendarDayInIsoMonth("2027-04", 31)).toBe("2027-04-30");
  });

  it("moves the 30th to February 29 in a leap year", () => {
    expect(calendarDayInIsoMonth("2028-02", 30)).toBe("2028-02-29");
  });
});
