import { describe, expect, it } from "vitest";

import { shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { dueDaysBetween } from "@/lib/schedule";

/** A budget or Bill with no cap unless `overrides` gives it one. */
function makeBudget(
  overrides: Partial<BudgetLedgerSavingsGoal>,
): BudgetLedgerSavingsGoal {
  const { targetAmount, ...budget } = makeGoal({
    createdAt: "2026-12-10",
    refills: true,
    targetAmount: undefined,
    ...overrides,
  });
  return targetAmount === undefined ? budget : { ...budget, targetAmount };
}

const phone = makeBudget({
  id: "phone",
  priority: 1,
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  periodAmount: 60,
  bill: { nextDueOn: "2027-01-01" },
  openingAmount: 70,
});
const cleaner = makeBudget({
  id: "cleaner",
  priority: 2,
  cadence: { anchorOn: "2027-01-06", every: 1, unit: "week" },
  periodAmount: 25,
  bill: { nextDueOn: "2027-01-06" },
  priorSettings: {
    // It cost less until May.
    "2027-05-12": {
      cadence: { anchorOn: "2027-01-06", every: 1, unit: "week" },
      periodAmount: 20,
      priority: 2,
    },
  },
});
const water = makeBudget({
  id: "water",
  priority: 3,
  cadence: { anchorOn: "2027-02-10", every: 3, unit: "month" },
  periodAmount: 90,
  bill: { nextDueOn: "2027-02-10" },
});
const eatingOut = makeBudget({
  id: "eating-out",
  priority: 4,
  monthlyAmount: 120,
  openingAmount: 120,
  targetAmount: 50,
});
const fuel = makeBudget({
  id: "fuel",
  priority: 5,
  monthlyAmount: 80,
  priorSettings: { "2027-04-15": { monthlyAmount: 60, priority: 5 } },
});
const older = makeBudget({ id: "older", priority: 6, targetAmount: 150 });
const trip = makeGoal({
  id: "trip",
  priority: 7,
  createdAt: "2026-12-10",
  targetAmount: 900,
});
const goals = [phone, cleaner, water, eatingOut, fuel, older, trip];

/** The records as they were on `day`, before any later change. */
const goalsOn = (day: string) =>
  goals.map((goal) => {
    const later = Object.keys(goal.priorSettings ?? {}).find((on) => on > day);
    return later === undefined
      ? goal
      : { ...goal, ...goal.priorSettings?.[later], priorSettings: undefined };
  });

const MONTHS = Array.from({ length: 10 }, (_, index) =>
  shiftIsoMonth("2026-12", index),
);

const billPayments = (
  bill: BudgetLedgerSavingsGoal,
  amount: number,
): BudgetLedgerTransaction[] =>
  bill.cadence === undefined
    ? []
    : dueDaysBetween(bill.cadence, "2027-01-01", "2027-09-20").map((day) => ({
        ...makeGoalPurchase(bill.id, day, amount),
        billDueOn: day,
      }));

// Deposits that fall short in some months and run over in others, and
// spending under, over and across the months' ends.
const transactions = [
  makeDeposit("2026-12-01", 400),
  ...MONTHS.flatMap((month, index) => [
    makeDeposit(`${month}-15`, [620, 310, 700, 480, 900][index % 5] ?? 0),
    makeGoalPurchase(
      "eating-out",
      `${month}-20`,
      [45, 160, 0.5][index % 3] ?? 0,
    ),
    makeGoalPurchase("fuel", `${month}-28`, [75.25, 20, 110][index % 3] ?? 0),
    makeExpense(`${month}-22`, 35.1),
  ]),
  makeEarmark("trip", "2027-03-03", 100),
  makeEarmark("eating-out", "2027-06-03", 40),
  makeGoalPurchase("trip", "2027-07-07", 450),
  makeGoalPurchase("older", "2027-02-11", 60),
  ...billPayments(phone, 60),
  ...billPayments(cleaner, 21.5),
  ...billPayments(water, 97),
];

/**
 * Recorded on the replay as it was before Budgets with a cadence got their
 * own rules (#1307), so those rules can't move a monthly Budget's or a Bill's
 * figures. A change here is a change to money the owner's Ledgers show:
 * update it only when that is the point of the change. Last updated for #1376,
 * for two reasons. Bills changed: a month costs what was paid in it (#1321),
 * and money that had left past a cap no longer counts as collected (#1358).
 * The fixture did too: each month now replays the records as they stood then
 * (`goalsOn`), and each Bill payment names its due day, as the app's do.
 */
describe("computeLedgerGoalFunding — monthly Budgets and Bills (#1307)", () => {
  it.each(MONTHS)("replays to the same figures through %s", (month) => {
    const { history, periods, ...figures } = computeLedgerGoalFunding(
      goalsOn(`${month}-25`),
      transactions.filter((tx) => tx.date <= `${month}-25`),
      undefined,
      month,
      `${month}-25`,
    );
    expect(Object.keys(history).length).toBeGreaterThan(0);
    expect(periods).toEqual({});
    expect(figures).toMatchSnapshot();
  });
});
