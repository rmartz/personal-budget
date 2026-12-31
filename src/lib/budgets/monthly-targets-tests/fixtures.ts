import { billRowFactsById } from "@/lib/bills/bill-row";
import {
  type MonthlyTargets,
  monthlyTargets,
} from "@/lib/budgets/monthly-targets";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isGoalOpen,
  splitBudgets,
} from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import {
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

export function makeBudget(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  const budget = makeGoal({
    createdAt: "2026-12-01",
    id: "groceries",
    refills: true,
    ...overrides,
  });
  if (overrides.targetAmount === undefined) delete budget.targetAmount;
  return budget;
}

/** Rent: $1,000 due on the 20th of every month. */
export function makeRent(overrides: Partial<BudgetLedgerSavingsGoal> = {}) {
  return makeBudget({
    bill: { nextDueOn: "2026-12-20" },
    cadence: { anchorOn: "2026-12-20", every: 1, unit: "month" },
    id: "rent",
    periodAmount: 1000,
    ...overrides,
  });
}

/** Rent's settings before a change of its amount. */
export const PRIOR_RENT = {
  cadence: {
    anchorOn: "2026-12-20",
    every: 1,
    unit: "month" as const,
  },
  periodAmount: 1000,
  priority: 1,
};

/** Car Insurance: $1,200 due every January 20. */
export function makeInsurance(openingAmount: number) {
  return makeRent({
    cadence: { anchorOn: "2027-01-20", every: 12, unit: "month" },
    id: "insurance",
    openingAmount,
    periodAmount: 1200,
  });
}

export const payRent = (date: string) =>
  makeExpense(date, 1000, { billDueOn: date, goalId: "rent" });

/** The open records' targets on `today`, as the replay leaves them. */
export function monthlyTargetsOn(
  today: string,
  records: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[] = [],
): MonthlyTargets {
  const { budgets } = splitBudgets(
    withGoalFunding(records, transactions, today),
  );
  const open = budgets.filter(isGoalOpen);
  return monthlyTargets(
    open,
    billRowFactsById(open, {}, transactions, today),
    today.slice(0, 7),
  );
}

/** `monthlyTargetsOn` as amounts: [this month, next month]. */
export function targetsOn(...args: Parameters<typeof monthlyTargetsOn>) {
  const targets = monthlyTargetsOn(...args);
  const amounts = (kind: "bills" | "budgets") =>
    targets[kind] && [
      targets[kind].thisMonth.amount,
      targets[kind].nextMonth.amount,
    ];
  return { bills: amounts("bills"), budgets: amounts("budgets") };
}
