import { describe, expect, it } from "vitest";

import {
  budgetSpentAmounts,
  computeBudgetFigures,
} from "@/lib/budgets/budget-figures";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

// $10 a month, with a $500 carryover cap.
const fun = makeGoal({
  createdAt: "2026-05-01",
  id: "fun",
  monthlyAmount: 10,
  priority: 2,
  refills: true,
  targetAmount: 500,
});
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 10_000 });

// A deposit on the 2nd of each month from May to December, the last of which
// collects no money for January: December only covers its own month.
const earlier = [5, 6, 7, 8, 9, 10, 11, 12].map((month) =>
  makeDeposit(`2026-${String(month).padStart(2, "0")}-02`, 10),
);
const january = makeDeposit("2027-01-10", 10);

/** What `budget` shows in January 2027, from the replay. */
function januaryFigures(
  transactions: BudgetLedgerTransaction[],
  budget: BudgetLedgerSavingsGoal = fun,
  others: BudgetLedgerSavingsGoal[] = [roof],
) {
  const { collected, funded } = computeLedgerGoalFunding(
    [budget, ...others],
    transactions,
    undefined,
    "2027-01",
  );
  return computeBudgetFigures(
    {
      ...budget,
      collected: collected[budget.id],
      fundedAmount: funded[budget.id] ?? 0,
    },
    budgetSpentAmounts(transactions)[budget.id] ?? 0,
    "2027-01",
    budgetSpentAmounts(transactions, "2027-01")[budget.id] ?? 0,
  );
}

describe("computeLedgerGoalFunding — what a monthly Budget carried in (#1451)", () => {
  it.each([
    ["no spending", 0, 90, 80],
    ["spending within January's $10", 5, 85, 80],
    ["spending into the carried-over money", 50, 40, 40],
    ["spending past everything", 100, -10, 0],
  ])("stays $80 with %s", (_, spent, available, left) => {
    const spending =
      spent > 0 ? [makeGoalPurchase("fun", "2027-01-15", spent)] : [];
    expect(januaryFigures([...earlier, january, ...spending])).toMatchObject({
      availableAmount: available,
      carriedInAmount: 80,
      carriedOverAmount: left,
    });
  });

  it("is $80 before January's deposit arrives", () => {
    const spending = makeGoalPurchase("fun", "2027-01-05", 50);
    expect(januaryFigures([...earlier, spending])).toMatchObject({
      availableAmount: 30,
      carriedInAmount: 80,
    });
  });

  it("stays $80 when the deposit arrives after the spending", () => {
    const spending = makeGoalPurchase("fun", "2027-01-05", 50);
    expect(januaryFigures([...earlier, spending, january])).toMatchObject({
      availableAmount: 40,
      carriedInAmount: 80,
    });
  });

  it("leaves out what its carryover cap gave back on the 1st", () => {
    const spending = makeGoalPurchase("fun", "2027-01-15", 25);
    expect(
      januaryFigures([...earlier, january, spending], {
        ...fun,
        targetAmount: 30,
      }).carriedInAmount,
    ).toBe(30);
  });

  it("is unchanged by money another Goal gives back during the month", () => {
    const trip = makeGoal({
      closedAt: "2027-01-12",
      id: "trip",
      priority: 3,
      targetAmount: 40,
    });
    expect(
      januaryFigures(
        [...earlier, makeDeposit("2026-12-03", 100), january],
        fun,
        [trip, roof],
      ).carriedInAmount,
    ).toBe(80);
  });

  it("counts an opening taken this month as this month's money", () => {
    const opened = {
      ...fun,
      createdAt: "2027-01-08",
      openingAmount: 10,
    };
    expect(
      januaryFigures(
        [
          makeDeposit("2026-12-02", 50),
          makeGoalPurchase("fun", "2027-01-15", 4),
        ],
        opened,
        [{ ...roof, createdAt: "2027-01-20" }],
      ),
    ).toMatchObject({ availableAmount: 6, carriedInAmount: 0 });
  });
});
