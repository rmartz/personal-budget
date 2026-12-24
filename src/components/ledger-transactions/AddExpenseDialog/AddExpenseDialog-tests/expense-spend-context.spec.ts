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
        scheduled: [],
      }).budgetAvailable,
    ).toEqual({ amounts: { food: 250 }, month: "2026-12" });
  });

  it("leaves the ledger out while it isn't read whole", () => {
    expect(
      expenseSpendContext({
        budgets: [food],
        posted: [lunch],
        postedThrough: "2026-12-23",
        scheduled: [],
      }).ledgerSpend,
    ).toBeUndefined();
  });

  it("gives back to a budget the expense being edited", () => {
    expect(
      expenseSpendContext({
        budgets: [food],
        excludeId: lunch.id,
        posted: [lunch],
        postedThrough: "2026-12-23",
        scheduled: [],
      }).budgetAvailable?.amounts,
    ).toEqual({ food: 400 });
  });

  it("leaves the expense being edited out of the ledger", () => {
    const later = makeSpendTransaction(
      BudgetLedgerTransactionType.Expense,
      50,
      "2027-01-02",
    );
    expect(
      expenseSpendContext({
        budgets: [],
        excludeId: later.id,
        ledger: {},
        posted: [lunch],
        postedThrough: "2026-12-23",
        scheduled: [later],
      }).ledgerSpend,
    ).toEqual({ ledger: {}, posted: [lunch], scheduled: [] });
  });

  it("passes the scheduled transactions on apart from the posted ones", () => {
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
        scheduled: [later],
      }).ledgerSpend?.scheduled,
    ).toEqual([later]);
  });
});
