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
import {
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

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

// $10 on the 2nd of each month from May to December, so each only covers its
// own month and December leaves nothing for January.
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
      carriedOverLeftAmount: left,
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

// $100 a week from Monday, January 4. $20 of the first week's is spent, so the
// week of the 11th starts with $80 from before.
describe("computeLedgerGoalFunding — what a weekly Budget carried in (#1451)", () => {
  const weekly = (
    spending: Scenario["spending"] = [],
    rest: Partial<Scenario> = {},
  ) =>
    figuresOn("2027-01-13", {
      first: {
        amount: 100,
        cadence: { anchorOn: "2026-12-28", every: 1, unit: "week" },
      },
      spending: [["2027-01-05", 20], ...spending],
      ...rest,
    });

  it.each([
    ["no spending", 0, 180, 80],
    ["spending within the week's $100", 40, 140, 80],
    ["spending into the carried-over money", 140, 40, 40],
    ["spending past everything", 200, -20, 0],
  ])("stays $80 with %s", (_, spent, left, carriedOverLeft) => {
    expect(weekly(spent > 0 ? [["2027-01-12", spent]] : [])).toMatchObject({
      carriedIn: 80,
      carriedOver: carriedOverLeft,
      left,
    });
  });

  it("is $80 before a deposit pays for the week", () => {
    // It opened with the first week's $100 only.
    expect(weekly([["2027-01-12", 50]], { opensWith: 100 })).toMatchObject({
      carriedIn: 80,
      left: 30,
    });
  });

  it("stays $80 when the deposit arrives after the spending", () => {
    expect(
      weekly([["2027-01-12", 50]], {
        deposits: [["2027-01-13", 100]],
        opensWith: 100,
      }),
    ).toMatchObject({ carriedIn: 80, left: 130 });
  });

  it("adds what a late deposit pays the week before", () => {
    // It opened with $30 and carried $10 of it in. The deposit pays the first
    // week its other $70, which that week didn't spend, then this week's $100.
    expect(
      weekly([], { deposits: [["2027-01-13", 1000]], opensWith: 30 }),
    ).toMatchObject({ carriedIn: 80, left: 180 });
  });

  // On the 13th it changes to every 2 weeks, which begins with a whole $100.
  it.each([
    ["after the change, as in any period", "2027-01-14", 80, 40],
    ["on the day of the change, as made before it", "2027-01-13", 40, 140],
  ] as const)("counts $140 spent %s", (_, day, carriedIn, left) => {
    const everyWeek = {
      anchorOn: "2026-12-28",
      every: 1,
      unit: "week",
    } as const;
    expect(
      figuresOn("2027-01-14", {
        changes: [
          [
            "2027-01-13",
            {
              amount: 100,
              cadence: { ...everyWeek, anchorOn: "2027-01-13", every: 2 },
            },
          ],
        ],
        first: { amount: 100, cadence: everyWeek },
        spending: [
          ["2027-01-05", 20],
          [day, 140],
        ],
      }),
    ).toMatchObject({ carriedIn, left });
  });

  it("is nothing when the week before overspent", () => {
    expect(weekly([["2027-01-06", 130]])).toMatchObject({
      carriedIn: 0,
      left: 50,
    });
  });
});
