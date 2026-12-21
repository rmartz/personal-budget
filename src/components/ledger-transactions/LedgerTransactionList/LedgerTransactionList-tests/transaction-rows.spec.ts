import { describe, expect, it } from "vitest";

import {
  deleteDialogPropsOf,
  transactionRowsOf,
} from "@/components/ledger-transactions/LedgerTransactionList/transaction-rows";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

function makeDeposit(goalId: string): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-03-09",
    createdAt: new Date("2026-03-09T12:00:00.000Z"),
    order: "V",
    amount: 500,
    description: "Bonus",
    goalId,
  };
}

function rowFor(goalId: string, budgetIds = new Set<string>()) {
  const [row] = transactionRowsOf(
    [makeDeposit(goalId)],
    { italy: "Italy", fuel: "Fuel" },
    budgetIds,
  );
  return row;
}

describe("transactionRowsOf", () => {
  it("marks a deposit for a goal as an earmark", () => {
    expect(rowFor("italy")?.goalLink?.isEarmark).toBe(true);
  });

  it("reads a deposit naming a budget as the budget's, not an earmark", () => {
    expect(rowFor("fuel", new Set(["fuel"]))?.goalLink?.isEarmark).toBe(false);
  });
});

describe("deleteDialogPropsOf", () => {
  it("names the open goal an earmarked deposit is for", () => {
    expect(deleteDialogPropsOf(rowFor("italy"), {})).toEqual({
      earmarkGoalName: "Italy",
    });
  });

  it("names no goal for a deposit for a closed goal", () => {
    expect(deleteDialogPropsOf(rowFor("italy"), { italy: "multi" })).toEqual(
      {},
    );
  });

  it("names no goal for a deposit into a budget", () => {
    expect(deleteDialogPropsOf(rowFor("fuel", new Set(["fuel"])), {})).toEqual(
      {},
    );
  });
});
