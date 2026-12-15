import { describe, expect, it } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

import { isGoalPurchase } from "./goal-purchase";

describe("isGoalPurchase", () => {
  it("treats no expense as a goal purchase until transactions link a goal (#754)", () => {
    expect(
      isGoalPurchase({
        amount: 100,
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
        date: "2026-12-02",
        description: "New bike",
        id: "tx-1",
        ledgerId: "ledger-1",
        order: "V",
        type: BudgetLedgerTransactionType.Expense,
      }),
    ).toBe(false);
  });
});
