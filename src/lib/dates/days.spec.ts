import { describe, expect, it } from "vitest";

import {
  calendarDayFromNumber,
  calendarDayInIsoMonth,
  calendarDayNumber,
  calendarDayOfMonth,
  calendarDayWeekday,
  dayAfter,
  daysInIsoMonth,
  formatCalendarDayNear,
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

describe("formatCalendarDayNear (#1346)", () => {
  it.each([
    ["later the same year", "2027-12-03", "2027-01-10", "Dec 3"],
    ["early next year", "2027-03-03", "2026-12-29", "Mar 3"],
    ["6 months off in another year", "2027-06-30", "2026-12-29", "Jun 30"],
    ["7 months off in another year", "2027-07-01", "2026-12-29", "Jul 1, 2027"],
    ["late last year", "2026-12-03", "2027-01-10", "Dec 3"],
    ["a day a year ago", "2026-01-03", "2027-01-10", "Jan 3, 2026"],
  ])("formats %s", (_name, day, today, expected) => {
    expect(formatCalendarDayNear(day, today)).toBe(expected);
  });
});

describe("calendarDayWeekday", () => {
  it.each([
    ["1969-12-28", 0],
    ["1970-01-01", 4],
    ["2027-01-04", 1],
    ["2027-01-09", 6],
  ])("gives %s as %i", (day, weekday) => {
    expect(calendarDayWeekday(day)).toBe(weekday);
  });
});

describe("dayAfter", () => {
  it("crosses a year", () => {
    expect(dayAfter("2026-12-31")).toBe("2027-01-01");
  });
});
