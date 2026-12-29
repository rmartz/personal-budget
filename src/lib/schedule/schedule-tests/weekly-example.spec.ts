import { describe, expect, it } from "vitest";

import { shiftIsoMonth } from "@/lib/dates";
import type { Cadence } from "@/lib/schedule";
import { allowanceCents, periodsStartingIn } from "@/lib/schedule";

// Design section 4a's worked example: a $100 weekly Budget whose weeks start
// on Fridays, added on 2027-01-01 (a Friday) with nothing set aside, spending
// each week's $100.
const WEEKLY_FRIDAYS: Cadence = {
  anchorOn: "2027-01-01",
  every: 1,
  unit: "week",
};
const PERIOD_CENTS = 10_000;

interface ExampleMonth {
  allowance: number;
  carriedOver: number;
  heldAfterAllowance: number;
  month: string;
  spent: number;
}

function replayExample(months: number): ExampleMonth[] {
  const rows: ExampleMonth[] = [];
  let held = 0;
  let month = "2027-01";
  for (let index = 0; index < months; index += 1) {
    const allowance = allowanceCents(WEEKLY_FRIDAYS, PERIOD_CENTS, held, month);
    const heldAfterAllowance = held + allowance;
    const spent =
      periodsStartingIn(WEEKLY_FRIDAYS, month).length * PERIOD_CENTS;
    held = heldAfterAllowance - spent;
    rows.push({
      allowance,
      carriedOver: held,
      heldAfterAllowance,
      month,
      spent,
    });
    month = shiftIsoMonth(month, 1);
  }
  return rows;
}

const rows = replayExample(48);

function row(month: string): ExampleMonth | undefined {
  return rows.find((candidate) => candidate.month === month);
}

describe("the $100-a-week example from 2027-01-01", () => {
  it.each([
    ["2027-01", 50_000, 50_000, 50_000, 0],
    ["2027-02", 43_637, 43_637, 40_000, 3637],
    ["2027-03", 43_637, 47_274, 40_000, 7274],
    ["2027-04", 43_637, 50_911, 50_000, 911],
    ["2027-07", 43_636, 51_820, 50_000, 1820],
    ["2027-10", 43_636, 52_728, 50_000, 2728],
    ["2027-12", 43_636, 50_000, 50_000, 0],
    // The design's table shows a steady $434.82 from January 2028, but with
    // $0 held then, 20 months to August 2029 hold 87 Fridays: $8,700, $3.60
    // more than 20 × $434.82. The rule spreads that, and later stretches'
    // shortfalls, as it does any other.
    ["2028-01", 43_500, 43_500, 40_000, 3500],
    ["2028-03", 43_514, 50_528, 50_000, 528],
  ])(
    "%s collects %i cents, holds %i, spends %i and carries %i",
    (month, allowance, heldAfterAllowance, spent, carriedOver) => {
      expect(row(month)).toEqual({
        allowance,
        carriedOver,
        heldAfterAllowance,
        month,
        spent,
      });
    },
  );

  it("collects $436.37 in May 2027 and drops a cent from June", () => {
    expect([row("2027-05")?.allowance, row("2027-06")?.allowance]).toEqual([
      43_637, 43_636,
    ]);
  });

  it("never runs short", () => {
    expect(rows.every((candidate) => candidate.carriedOver >= 0)).toBe(true);
  });
});
