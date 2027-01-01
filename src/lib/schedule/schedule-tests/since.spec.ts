import { describe, expect, it } from "vitest";

import { type Cadence, cadenceSince } from "@/lib/schedule";

const months = (anchorOn: string, every: number): Cadence => ({
  anchorOn,
  every,
  unit: "month",
});

describe("cadenceSince (#1376)", () => {
  it.each([
    ["a day later", months("2027-06-25", 12), "2025-06-20", "2025-06-25"],
    ["a day earlier", months("2027-06-15", 12), "2025-06-20", "2025-06-15"],
    ["other months", months("2027-12-20", 12), "2025-02-20", "2024-12-20"],
    [
      "a short month between",
      months("2027-03-01", 1),
      "2027-02-16",
      "2027-03-01",
    ],
    ["no change", months("2027-06-20", 12), "2027-06-20", "2027-06-20"],
    [
      "a first due day after it",
      months("2027-01-20", 1),
      "2027-06-20",
      "2027-01-20",
    ],
    [
      "months without its day",
      months("2027-05-31", 3),
      "2026-11-30",
      "2026-08-31",
    ],
    [
      "weeks",
      { anchorOn: "2027-01-20", every: 2, unit: "week" } as const,
      "2026-12-10",
      "2026-12-09",
    ],
  ])("goes back to the nearest cycle: %s", (_, cadence, first, expected) => {
    expect(cadenceSince(cadence, first).anchorOn).toBe(expected);
  });
});
