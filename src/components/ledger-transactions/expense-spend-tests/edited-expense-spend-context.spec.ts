import { describe, expect, it } from "vitest";

import { editedExpenseSpendContext } from "@/components/ledger-transactions/expense-spend";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

// Fuel: $100 a month, keeping at most $50 from past months.
const fuel = makeGoal({
  createdAt: "2026-10-01",
  id: "fuel",
  monthlyAmount: 100,
  refills: true,
  targetAmount: 50,
});
const gas = { ...makeExpense("2026-11-05", 80), goalId: "fuel", id: "gas" };
const later = { ...makeExpense("2027-01-02", 30), id: "later" };
const posted = [
  makeDeposit("2026-10-01", 100),
  makeDeposit("2026-11-01", 100),
  gas,
  makeDeposit("2026-11-20", 100),
  makeDeposit("2026-12-01", 100),
  makeDeposit("2026-12-10", 100),
];

function contextWithout(expense: BudgetLedgerTransaction) {
  return editedExpenseSpendContext({
    expense,
    ledger: {},
    posted,
    postedThrough: "2026-12-23",
    records: [fuel],
    scheduled: [later],
  });
}

describe("editedExpenseSpendContext", () => {
  it("funds the budgets again without the expense being edited", () => {
    // Without the expense, Fuel carries only its $50 cap into December and
    // collects this month's $100. Its funding as replayed with the expense
    // would leave it $230.
    expect(contextWithout(gas).budgetAvailable?.amounts).toEqual({
      fuel: 150,
    });
  });

  it("leaves the posted expense being edited out of the ledger", () => {
    expect(
      contextWithout(gas).ledgerSpend?.posted.map((tx) => tx.id),
    ).not.toContain("gas");
  });

  it("leaves a scheduled expense being edited out of the ledger", () => {
    expect(contextWithout(later).ledgerSpend?.scheduled).toEqual([]);
  });

  it("keeps the expense apart, with the Budget it is spent from", () => {
    expect(contextWithout(gas).ledgerSpend?.edited).toEqual({
      budget: fuel,
      expense: gas,
    });
  });
});
