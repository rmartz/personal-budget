import { describe, expect, it } from "vitest";

import {
  deleteDialogPropsOf,
  transactionRowsOf,
} from "@/components/ledger-transactions/LedgerTransactionList/transaction-rows";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const NOW = new Date("2026-03-20T12:00:00.000Z");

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
    NOW,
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

describe("transactionRowsOf — a starting balance", () => {
  function startingRow(date: string) {
    const [row] = transactionRowsOf(
      [
        {
          ...makeDeposit("italy"),
          goalId: undefined,
          kind: "startingBalance",
          date,
        },
      ],
      {},
      new Set(),
      NOW,
    );
    return row;
  }

  it("can still change in its own month", () => {
    expect(startingRow("2026-03-09")?.isLockedStartingBalance).toBe(false);
  });

  it("is locked once its month has closed", () => {
    expect(startingRow("2026-02-09")?.isLockedStartingBalance).toBe(true);
  });
});

describe("deleteDialogPropsOf", () => {
  it("names the open goal an earmarked deposit is for", () => {
    expect(deleteDialogPropsOf(rowFor("italy"), {})).toEqual({
      earmarkGoalName: "Italy",
    });
  });

  it("names no goal for a deposit for a closed goal", () => {
    expect(deleteDialogPropsOf(rowFor("italy"), { italy: {} })).toEqual({});
  });

  it("names no goal for a deposit into a budget", () => {
    expect(deleteDialogPropsOf(rowFor("fuel", new Set(["fuel"])), {})).toEqual(
      {},
    );
  });
});

describe("deleteDialogPropsOf — a closed goal's purchase", () => {
  function purchaseRow() {
    const [row] = transactionRowsOf(
      [
        {
          ...makeDeposit("italy"),
          type: BudgetLedgerTransactionType.Expense,
        },
      ],
      { italy: "Italy" },
      new Set(),
      NOW,
    );
    return row;
  }

  it("marks the purchase the goal closed on", () => {
    expect(
      deleteDialogPropsOf(purchaseRow(), {
        italy: { closingTransactionId: "tx-1" },
      }).closedGoalPurchase,
    ).toBe("closing");
  });

  it("marks any other purchase of the closed goal", () => {
    expect(
      deleteDialogPropsOf(purchaseRow(), {
        italy: { closingTransactionId: "tx-2" },
      }).closedGoalPurchase,
    ).toBe("other");
  });
});
