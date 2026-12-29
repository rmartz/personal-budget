import { describe, expect, it } from "vitest";

import {
  formatIsoMonthLong,
  formatIsoMonthName,
  formatLocalIsoMonth,
  hasIsoMonthEndedEverywhere,
  isIsoMonth,
  latestIsoMonthAnywhere,
  shiftIsoMonth,
} from "@/lib/dates/months";

describe("isIsoMonth", () => {
  it("accepts a YYYY-MM month", () => {
    expect(isIsoMonth("2026-09")).toBe(true);
  });

  it("rejects month 13", () => {
    expect(isIsoMonth("2026-13")).toBe(false);
  });

  it("rejects a day", () => {
    expect(isIsoMonth("2026-09-01")).toBe(false);
  });
});

describe("formatLocalIsoMonth", () => {
  it("writes the local calendar month, zero-padded", () => {
    expect(formatLocalIsoMonth(new Date(2026, 8, 30, 23, 30))).toBe("2026-09");
  });
});

describe("shiftIsoMonth", () => {
  it("moves forward across a year boundary", () => {
    expect(shiftIsoMonth("2026-12", 1)).toBe("2027-01");
  });

  it("moves backward across a year boundary", () => {
    expect(shiftIsoMonth("2026-01", -2)).toBe("2025-11");
  });
});

describe("formatIsoMonthLong", () => {
  it("writes the month out in full", () => {
    expect(formatIsoMonthLong("2026-11")).toBe("November 2026");
  });
});

describe("hasIsoMonthEndedEverywhere", () => {
  it("keeps the month open until it ends at UTC−12", () => {
    expect(
      hasIsoMonthEndedEverywhere("2026-11", new Date("2026-12-01T11:59:59Z")),
    ).toBe(false);
  });

  it("ends the month at 12:00 UTC on the next month's 1st", () => {
    expect(
      hasIsoMonthEndedEverywhere("2026-11", new Date("2026-12-01T12:00:00Z")),
    ).toBe(true);
  });

  it("ends December in the next year", () => {
    expect(
      hasIsoMonthEndedEverywhere("2026-12", new Date("2027-01-01T12:00:00Z")),
    ).toBe(true);
  });

  it("keeps a future month open", () => {
    expect(
      hasIsoMonthEndedEverywhere("2027-03", new Date("2026-12-16T00:00:00Z")),
    ).toBe(false);
  });
});

describe("latestIsoMonthAnywhere", () => {
  it("is next month once it has begun at UTC+14", () => {
    expect(latestIsoMonthAnywhere(new Date("2026-11-30T10:00:00.000Z"))).toBe(
      "2026-12",
    );
  });

  it("is this month before next month begins at UTC+14", () => {
    expect(latestIsoMonthAnywhere(new Date("2026-11-30T09:59:59.999Z"))).toBe(
      "2026-11",
    );
  });
});

describe("formatIsoMonthName", () => {
  it("names a month alone", () => {
    expect(formatIsoMonthName("2027-03")).toBe("March");
  });

  it("reads January and December by the month's own number", () => {
    expect(
      ["2027-01", "2026-12"].map((month) => formatIsoMonthName(month)),
    ).toEqual(["January", "December"]);
  });
});
