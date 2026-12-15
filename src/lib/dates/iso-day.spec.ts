import { describe, expect, it } from "vitest";

import {
  formatLocalIsoDay,
  formatLocalIsoMonth,
  formatUtcIsoDay,
  parseLocalIsoDay,
  parseUtcIsoDay,
} from "@/lib/dates/iso-day";

describe("formatLocalIsoDay", () => {
  it("writes the local calendar day, zero-padded", () => {
    expect(formatLocalIsoDay(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("formatLocalIsoMonth", () => {
  it("writes the local calendar month, zero-padded", () => {
    expect(formatLocalIsoMonth(new Date(2026, 8, 30, 23, 30))).toBe("2026-09");
  });
});

describe("formatUtcIsoDay", () => {
  it("writes the UTC calendar day", () => {
    expect(formatUtcIsoDay(new Date(Date.UTC(2026, 0, 5, 23, 30)))).toBe(
      "2026-01-05",
    );
  });
});

describe("parseLocalIsoDay", () => {
  it("reads a day as local midnight", () => {
    expect(parseLocalIsoDay("2026-01-05").getTime()).toBe(
      new Date(2026, 0, 5).getTime(),
    );
  });

  it("reads a non-day as an Invalid Date", () => {
    expect(parseLocalIsoDay("").getTime()).toBeNaN();
  });
});

describe("parseUtcIsoDay", () => {
  it("reads a day as UTC midnight", () => {
    expect(parseUtcIsoDay("2026-01-05").getTime()).toBe(Date.UTC(2026, 0, 5));
  });

  it("reads a non-day as an Invalid Date", () => {
    expect(parseUtcIsoDay("not a day").getTime()).toBeNaN();
  });
});
