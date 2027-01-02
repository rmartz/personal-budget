import { describe, expect, it } from "vitest";

import {
  compareMonthlyCost,
  type CostRecord,
} from "@/lib/budgets/monthly-cost-order";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const ANCHOR = "2027-01-01";
const WEEKLY: Cadence = { anchorOn: ANCHOR, every: 1, unit: "week" };
const TWICE_MONTHLY: Cadence = {
  anchorOn: ANCHOR,
  every: 1,
  secondDay: 15,
  unit: "twiceMonthly",
};
const everyMonths = (every: number): Cadence => ({
  anchorOn: ANCHOR,
  every,
  unit: "month",
});

const sortedNames = (records: CostRecord[]) =>
  records.toSorted(compareMonthlyCost).map(({ name }) => name);

describe("compareMonthlyCost (#1446)", () => {
  it("puts the highest average monthly cost first, whatever the cadence", () => {
    expect(
      sortedNames([
        { cadence: everyMonths(12), name: "yearly, $50", periodAmount: 600 },
        { monthlyAmount: 300, name: "monthly, $300" },
        { cadence: WEEKLY, name: "weekly, about $435", periodAmount: 100 },
        { cadence: everyMonths(3), name: "quarterly, $100", periodAmount: 300 },
        { cadence: TWICE_MONTHLY, name: "twice, $400", periodAmount: 200 },
      ]),
    ).toEqual([
      "weekly, about $435",
      "twice, $400",
      "monthly, $300",
      "quarterly, $100",
      "yearly, $50",
    ]);
  });

  it("goes by name where the cost is the same", () => {
    expect(
      sortedNames([
        { monthlyAmount: 50, name: "Pets" },
        { cadence: everyMonths(12), name: "Car", periodAmount: 600 },
        { monthlyAmount: 50, name: "Fuel" },
      ]),
    ).toEqual(["Car", "Fuel", "Pets"]);
  });

  it("puts a Budget with no amount last, after one of $0", () => {
    expect(
      sortedNames([
        { name: "A Budget with no amount" },
        { monthlyAmount: 0, name: "Nothing" },
        { monthlyAmount: 5, name: "Something" },
      ]),
    ).toEqual(["Something", "Nothing", "A Budget with no amount"]);
  });
});

describe("funding and the listed order (#1446)", () => {
  const bill = {
    bill: { nextDueOn: "2027-02-01" },
    cadence: { anchorOn: "2027-02-01", every: 1, unit: "month" },
    refills: true,
    targetAmount: undefined,
  } as const;
  const cheap = makeGoal({
    ...bill,
    id: "cheap",
    name: "Cheap",
    periodAmount: 50,
    priority: 1,
  });
  const costly = makeGoal({
    ...bill,
    id: "costly",
    name: "Costly",
    periodAmount: 500,
    priority: 2,
  });

  it("sets money aside by stored priority when it runs short, not by cost", () => {
    const listed = [cheap, costly].toSorted(compareMonthlyCost);
    const deposits = [makeDeposit("2027-01-05", 80)];
    expect(listed).toEqual([costly, cheap]);
    expect(computeLedgerGoalFunding(listed, deposits).funded).toEqual(
      computeLedgerGoalFunding([cheap, costly], deposits).funded,
    );
    expect(computeLedgerGoalFunding(listed, deposits).funded).toEqual({
      cheap: 50,
      costly: 30,
    });
  });
});
