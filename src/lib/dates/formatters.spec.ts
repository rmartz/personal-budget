import { describe, expect, it } from "vitest";

import { formatCalendarDay } from "@/lib/dates/formatters";

describe("formatCalendarDay", () => {
  it("writes the stored day, whatever the reader's timezone", () => {
    expect(formatCalendarDay("2026-03-01")).toBe("Mar 1, 2026");
  });
});
