import { describe, expect, it } from "vitest";

import {
  expenseSpendContext,
  expenseSpendOf,
} from "@/components/ledger-transactions/expense-spend";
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
    ).toEqual({ amounts: { food: 250 }, month: "2026-12", periods: {} });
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

describe("expenseSpendOf — a Budget with a cadence (#1307)", () => {
  // $64 left in the week from Monday December 21.
  const budgetAvailable = {
    amounts: { food: 64 },
    month: "2026-12",
    periods: { food: { end: "2026-12-27", start: "2026-12-21" } },
  };
  const spendOn = (date: string) =>
    expenseSpendOf({
      amount: "100",
      budgetAvailable,
      budgetId: "food",
      budgets: [{ id: "food", kind: "budget", name: "Food" }],
      date,
    });

  it("checks a spend in its current period", () => {
    expect(spendOn("2026-12-27").outcome.budgetOver).toBe(36);
  });

  it("says when its next period starts", () => {
    expect(spendOn("2026-12-27").budgetNextOn).toBe("2026-12-28");
  });

  it.each(["2026-12-20", "2026-12-28"])(
    "leaves %s, outside its current period, unchecked",
    (date) => {
      expect(spendOn(date).outcome.budgetOver).toBe(0);
    },
  );
});
