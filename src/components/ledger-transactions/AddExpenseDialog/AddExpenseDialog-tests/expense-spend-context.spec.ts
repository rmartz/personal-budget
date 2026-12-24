import { describe, expect, it } from "vitest";

import { expenseSpendContext } from "@/components/ledger-transactions/AddExpenseDialog";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { makeSpendTransaction } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const food = {
  collected: [{ amount: 400, month: "2026-12" }],
  fundedAmount: 400,
  id: "food",
  monthlyAmount: 400,
  targetAmount: 400,
};
const lunch = {
  ...makeSpendTransaction(
    BudgetLedgerTransactionType.Expense,
    150,
    "2026-12-05",
  ),
  goalId: "food",
};

describe("expenseSpendContext", () => {
  it("gives each budget's available amount in the posted-through month", () => {
    expect(
      expenseSpendContext({
        budgets: [food],
        posted: [lunch],
        postedThrough: "2026-12-23",
        transactions: [lunch],
      }).budgetAvailable,
    ).toEqual({ amounts: { food: 250 }, month: "2026-12" });
  });

  it("leaves the ledger out while it isn't read whole", () => {
    expect(
      expenseSpendContext({
        budgets: [food],
        posted: [lunch],
        postedThrough: "2026-12-23",
        transactions: [lunch],
      }).ledgerSpend,
    ).toBeUndefined();
  });

  it("replays every transaction, scheduled ones too", () => {
    const later = makeSpendTransaction(
      BudgetLedgerTransactionType.Deposit,
      50,
      "2027-01-02",
    );
    expect(
      expenseSpendContext({
        budgets: [],
        ledger: {},
        posted: [lunch],
        postedThrough: "2026-12-23",
        transactions: [lunch, later],
      }).ledgerSpend?.transactions,
    ).toEqual([lunch, later]);
  });
});
