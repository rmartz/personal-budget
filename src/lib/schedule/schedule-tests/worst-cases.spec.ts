import { describe, expect, it } from "vitest";

import {
  calendarDayFromNumber,
  calendarDayNumber,
  shiftIsoMonth,
} from "@/lib/dates";
import type { Cadence } from "@/lib/schedule";
import { capCents, periodsStartingIn } from "@/lib/schedule";

// Design section 4a's worst-case table, over a full 400-year Gregorian
// calendar (2000–2399), for every weekday a week cadence can start on.
const MONTHS = 400 * 12;
const HORIZON = 36;
const WEEKS_A_MONTH = 20_871 / 4800;

function weekCadences(every: number): Cadence[] {
  const first = calendarDayNumber("2000-01-01");
  return Array.from({ length: 7 * every }, (_, offset) => ({
    anchorOn: calendarDayFromNumber(first + offset),
    every,
    unit: "week" as const,
  }));
}

function monthlyCounts(cadence: Cadence): number[] {
  return Array.from(
    { length: MONTHS },
    (_, offset) =>
      periodsStartingIn(cadence, shiftIsoMonth("2000-01", offset)).length,
  );
}

interface Buffer {
  lookAhead: number;
  periods: number;
}

/**
 * The most a record must hold at the start of a month, in periods, to keep
 * the steady amount enough over the next `horizon` months, and how far ahead
 * the month that needs it is.
 */
function largestBuffer(
  counts: number[],
  rate: number,
  horizon: number,
): Buffer {
  let largest: Buffer = { lookAhead: 0, periods: 0 };
  for (let start = 0; start + horizon <= counts.length; start += 1) {
    let need = 0;
    for (let k = 1; k <= horizon; k += 1) {
      need += counts[start + k - 1] ?? 0;
      const periods = need - rate * k;
      if (periods > largest.periods) largest = { lookAhead: k, periods };
    }
  }
  return largest;
}

function share(counts: number[], periods: number): number {
  return counts.filter((count) => count === periods).length / counts.length;
}

function hasTwoInARow(counts: number[], periods: number): boolean {
  return counts.some(
    (count, index) => count === periods && counts[index + 1] === periods,
  );
}

const weekly = weekCadences(1).map(monthlyCounts);
const everyTwoWeeks = weekCadences(2).map(monthlyCounts);

function worstBuffer(allCounts: number[][], rate: number, horizon: number) {
  return allCounts
    .map((counts) => largestBuffer(counts, rate, horizon))
    .reduce((worst, buffer) =>
      buffer.periods > worst.periods ? buffer : worst,
    );
}

describe("weekly worst cases", () => {
  it("has 4 or 5 periods a month", () => {
    expect(new Set(weekly.flat())).toEqual(new Set([4, 5]));
  });

  it("has the extra period in 34.8% of months", () => {
    expect(share(weekly.flat(), 5)).toBeCloseTo(0.348, 3);
  });

  it("never has two 5-period months in a row", () => {
    expect(weekly.some((counts) => hasTwoInARow(counts, 5))).toBe(false);
  });

  it("needs a buffer of 1.21 periods", () => {
    const worst = worstBuffer(weekly, WEEKS_A_MONTH, HORIZON);
    expect(worst.periods.toFixed(2)).toBe("1.21");
  });

  it("needs that buffer for a month 31 months ahead", () => {
    const worst = worstBuffer(weekly, WEEKS_A_MONTH, HORIZON);
    expect(worst.lookAhead).toBe(31);
  });

  it("needs 1.17 periods within 12 months", () => {
    const worst = worstBuffer(weekly, WEEKS_A_MONTH, 12);
    expect(worst.periods.toFixed(2)).toBe("1.17");
  });

  it("caps above the buffer plus the fullest month", () => {
    const worst = worstBuffer(weekly, WEEKS_A_MONTH, HORIZON);
    const cap = capCents(
      { anchorOn: "2027-01-01", every: 1, unit: "week" },
      10_000,
    );
    expect(cap).toBeGreaterThanOrEqual((5 + worst.periods) * 10_000);
  });
});

describe("every-2-weeks worst cases", () => {
  it("has 2 or 3 periods a month", () => {
    expect(new Set(everyTwoWeeks.flat())).toEqual(new Set([2, 3]));
  });

  it("has the extra period in 17.4% of months", () => {
    expect(share(everyTwoWeeks.flat(), 3)).toBeCloseTo(0.174, 3);
  });

  it("never has two 3-period months in a row", () => {
    expect(everyTwoWeeks.some((counts) => hasTwoInARow(counts, 3))).toBe(false);
  });

  it("needs a buffer of 1.09 periods", () => {
    const worst = worstBuffer(everyTwoWeeks, WEEKS_A_MONTH / 2, HORIZON);
    expect(worst.periods.toFixed(2)).toBe("1.09");
  });

  it("needs that buffer for a month 11 months ahead", () => {
    const worst = worstBuffer(everyTwoWeeks, WEEKS_A_MONTH / 2, HORIZON);
    expect(worst.lookAhead).toBe(11);
  });

  it("caps above the buffer plus the fullest month", () => {
    const worst = worstBuffer(everyTwoWeeks, WEEKS_A_MONTH / 2, HORIZON);
    const cap = capCents(
      { anchorOn: "2027-01-01", every: 2, unit: "week" },
      10_000,
    );
    expect(cap).toBeGreaterThanOrEqual((3 + worst.periods) * 10_000);
  });
});

describe("wider week cadences", () => {
  it.each([3, 4, 6])(
    "every %i weeks caps above its buffer plus its fullest month",
    (every) => {
      const allCounts = weekCadences(every).map(monthlyCounts);
      const worst = worstBuffer(allCounts, WEEKS_A_MONTH / every, HORIZON);
      const fullest = allCounts
        .flat()
        .reduce((most, count) => Math.max(most, count), 0);
      const cadence: Cadence = { anchorOn: "2027-01-01", every, unit: "week" };
      expect(capCents(cadence, 10_000)).toBeGreaterThanOrEqual(
        (fullest + worst.periods) * 10_000,
      );
    },
  );
});

describe("twice-a-month worst cases", () => {
  it("always has 2 periods a month, so it needs no buffer", () => {
    const counts = monthlyCounts({
      anchorOn: "2000-01-15",
      every: 1,
      secondDay: 31,
      unit: "twiceMonthly",
    });
    expect(new Set(counts)).toEqual(new Set([2]));
  });
});
