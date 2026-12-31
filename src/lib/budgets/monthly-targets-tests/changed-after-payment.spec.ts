import { describe, expect, it } from "vitest";

import {
  makeRent,
  targetsOn,
} from "@/lib/budgets/monthly-targets-tests/fixtures";
import {
  makeDeposit,
  makeExpense,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { withSettingsRecorded } from "@/lib/goal-settings";

const every = (anchorOn: string, months = 1) => ({
  anchorOn,
  every: months,
  unit: "month" as const,
});

/** The sample Home Ledger's Bills, Rent first. */
const rent = makeRent({
  cadence: every("2026-12-01"),
  openingAmount: 1800,
  periodAmount: 1800,
});
const others = [
  makeRent({
    cadence: every("2026-12-20"),
    id: "electric",
    openingAmount: 120,
    periodAmount: 120,
  }),
  makeRent({
    cadence: every("2027-03-03", 6),
    id: "car-insurance",
    openingAmount: 400,
    periodAmount: 650,
  }),
  makeRent({
    cadence: every("2026-12-05"),
    id: "gym",
    openingAmount: 40,
    periodAmount: 40,
  }),
];

const pay = (goalId: string, date: string, amount: number) =>
  makeExpense(date, amount, { billDueOn: date, goalId, id: goalId });

const december = [
  makeDeposit("2026-11-30", 2400),
  makeDeposit("2026-12-02", 2100),
  pay("rent", "2026-12-01", 1800),
  pay("gym", "2026-12-05", 40),
  pay("electric", "2026-12-20", 120),
];

// Rent was paid at $1,800 on December 1. Only January's payment changes.
describe("monthlyTargets of Rent changed after it was paid (#1321)", () => {
  it.each([
    { day: "2026-12-30", january: 2068.34, periodAmount: 1800 },
    { day: "2026-12-30", january: 1968.34, periodAmount: 1700 },
    { day: "2026-12-31", january: 1968.34, periodAmount: 1700 },
    { day: "2026-12-30", january: 2168.34, periodAmount: 1900 },
    { day: "2026-12-31", january: 2168.34, periodAmount: 1900 },
  ])(
    "asks $january for January at $periodAmount from $day",
    ({ day, january, periodAmount }) => {
      const changed = withSettingsRecorded(
        rent,
        { ...rent, periodAmount },
        day,
      );
      expect(targetsOn(day, [changed, ...others], december).bills).toEqual([
        108.34,
        january,
      ]);
    },
  );
});
