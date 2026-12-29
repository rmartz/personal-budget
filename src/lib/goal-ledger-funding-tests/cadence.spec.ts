import { describe, expect, it } from "vitest";

import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { dueDaysBetween } from "@/lib/schedule";

// A $60 Bill due every 2 weeks from Friday 2027-01-01: January, April, July,
// October and December 2027 each have 3 payments. S = $130.45.
const phone = makeGoal({
  id: "phone",
  priority: 1,
  refills: true,
  createdAt: "2026-12-01",
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  periodAmount: 60,
  bill: { nextDueOn: "2027-01-01" },
  openingAmount: 70,
});
delete phone.targetAmount;

const payments = (
  goalId: string,
  from: string,
  through: string,
  amount: number,
): BudgetLedgerTransaction[] =>
  dueDaysBetween(
    { anchorOn: "2027-01-01", every: 2, unit: "week" },
    from,
    through,
  ).map((day) => ({
    ...makeGoalPurchase(goalId, day, amount),
    billDueOn: day,
  }));

describe("computeLedgerGoalFunding — cadences and Bills (#1291)", () => {
  it("collects a steady $130.45 a month for a $60 two-week Bill, through 3-payment months", () => {
    // $70 set aside covers the buffer, so each month's deposit of S is all
    // it collects, January's 3 payments included.
    const deposits = Array.from({ length: 12 }, (_, index) =>
      makeDeposit(`2027-${String(index + 1).padStart(2, "0")}-01`, 130.45),
    );
    const { collected, funded, owed } = computeLedgerGoalFunding(
      [phone],
      [
        makeDeposit("2026-11-01", 100),
        ...deposits,
        ...payments("phone", "2027-01-01", "2027-12-31", 60),
      ],
    );
    expect(collected["phone"]).toEqual(
      Array.from({ length: 12 }, (_, index) => ({
        amount: 130.45,
        month: `2027-${String(index + 1).padStart(2, "0")}`,
      })),
    );
    expect(owed["phone"]).toBeUndefined();
    expect(funded["phone"]).toBeCloseTo(70 + 12 * 130.45, 2);
  });

  it("funds Bills due this month, then Budgets, then other Bills' shares, then next month", () => {
    // Priority alone would put Water first and Rent last.
    const rent = makeGoal({
      id: "rent",
      priority: 3,
      refills: true,
      createdAt: "2026-12-31",
      cadence: { anchorOn: "2027-01-05", every: 1, unit: "month" },
      periodAmount: 500,
      bill: { nextDueOn: "2027-01-05" },
    });
    const food = makeGoal({
      id: "food",
      priority: 2,
      refills: true,
      createdAt: "2026-12-31",
      monthlyAmount: 300,
      targetAmount: 300,
    });
    // Due in March: a third of $90 a month until then.
    const water = makeGoal({
      id: "water",
      priority: 1,
      refills: true,
      createdAt: "2026-12-31",
      cadence: { anchorOn: "2027-03-10", every: 3, unit: "month" },
      periodAmount: 90,
      bill: { nextDueOn: "2027-03-10" },
    });
    for (const bill of [rent, water]) delete bill.targetAmount;
    const fundedBy = (amount: number) =>
      computeLedgerGoalFunding(
        [rent, food, water],
        [makeDeposit("2027-01-02", amount)],
      ).funded;
    expect(fundedBy(400)).toEqual({ food: 0, rent: 400, water: 0 });
    expect(fundedBy(700)).toEqual({ food: 200, rent: 500, water: 0 });
    expect(fundedBy(820)).toEqual({ food: 300, rent: 500, water: 20 });
    // February's Rent is due then too, so it pre-funds ahead of Food.
    expect(fundedBy(900)).toEqual({ food: 300, rent: 570, water: 30 });
    expect(fundedBy(1400)).toEqual({ food: 370, rent: 1000, water: 30 });
  });

  it("doesn't rank a Bill as due for a due day before it was created, whose payment is never written", () => {
    // Created after its December 1st payment: none is due in December.
    const rent = makeGoal({
      id: "rent",
      priority: 1,
      refills: true,
      createdAt: "2026-12-20",
      cadence: { anchorOn: "2026-01-01", every: 1, unit: "month" },
      periodAmount: 100,
      bill: { nextDueOn: "2027-01-01" },
    });
    delete rent.targetAmount;
    const food = makeGoal({
      id: "food",
      priority: 2,
      refills: true,
      createdAt: "2026-12-20",
      monthlyAmount: 300,
      targetAmount: 300,
    });
    const fundedBy = (amount: number) =>
      computeLedgerGoalFunding(
        [rent, food],
        [makeDeposit("2026-12-21", amount)],
      ).funded;
    // Food comes first in December, and Rent collects nothing for it.
    expect(fundedBy(300)).toEqual({ food: 300, rent: 0 });
    // Ahead, January's Rent payment is due, so Rent comes first.
    expect(fundedBy(600)).toEqual({ food: 500, rent: 100 });
  });

  it("caps a Bill at its derived cap, 4.09 payments every 2 weeks, beyond next month's collection", () => {
    // The earmark fills the $245.40 cap, so January collects nothing more;
    // February's allowance, collected ahead, is beyond the cap.
    const { collected, funded, unassigned } = computeLedgerGoalFunding(
      [{ ...phone, openingAmount: undefined }],
      [makeEarmark("phone", "2027-01-02", 1000)],
    );
    expect(funded["phone"]).toBe(375.85);
    expect(collected["phone"]).toEqual([{ amount: 130.45, month: "2027-02" }]);
    expect(unassigned).toBeCloseTo(624.15, 2);
  });
});

describe("computeLedgerGoalFunding — an underspent weekly Budget (#1291)", () => {
  const groceries = makeGoal({
    id: "groceries",
    priority: 1,
    refills: true,
    createdAt: "2026-12-01",
    cadence: { anchorOn: "2027-01-01", every: 1, unit: "week" },
    periodAmount: 100,
    openingAmount: 125,
  });
  delete groceries.targetAmount;
  // $100 a week from Friday 2027-01-01, $125 set aside. January collects
  // $434.82 for itself and $434.82 ahead for February, but spends only $300
  // of its 5 weeks, so February starts holding $694.64.
  const transactions = [
    makeDeposit("2026-11-01", 200),
    makeDeposit("2027-01-01", 900),
    makeGoalPurchase("groceries", "2027-01-10", 300),
    makeDeposit("2027-02-01", 434.82),
  ];

  it("with no cap, carries it all over and keeps collecting the steady amount", () => {
    const { collected, unassigned } = computeLedgerGoalFunding(
      [groceries],
      transactions,
    );
    expect(collected["groceries"]).toEqual([
      { amount: 434.82, month: "2027-01" },
      { amount: 434.82, month: "2027-02" },
      { amount: 434.82, month: "2027-03" },
    ]);
    expect(unassigned).toBeCloseTo(105.36, 2);
  });

  it("with a cap at its derived $621, collects only what the cap leaves", () => {
    // February's allowance, already collected, stays: only carried-over
    // money is capped. March's projected allowance is $400.
    const { collected } = computeLedgerGoalFunding(
      [{ ...groceries, targetAmount: 621 }],
      transactions,
    );
    expect(collected["groceries"]?.at(-1)).toEqual({
      amount: 400,
      month: "2027-03",
    });
  });
});
