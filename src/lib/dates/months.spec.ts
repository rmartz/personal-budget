import { describe, expect, it } from "vitest";

import { formatIsoMonthLong, formatLocalIsoMonth } from "@/lib/dates/months";

describe("formatLocalIsoMonth", () => {
  it("writes the local calendar month, zero-padded", () => {
    expect(formatLocalIsoMonth(new Date(2026, 8, 30, 23, 30))).toBe("2026-09");
  });
});

describe("formatIsoMonthLong", () => {
  it("writes the month out in full", () => {
    expect(formatIsoMonthLong("2026-11")).toBe("November 2026");
  });
});
