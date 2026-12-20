import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction>,
): BudgetLedgerTransaction {
  return {
    amount: 100,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    date: "2026-12-02",
    description: "New bike",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Expense,
    ...overrides,
  };
}

describe("goalLinkOf", () => {
  const { Deposit, Expense } = BudgetLedgerTransactionType;

  it.each([
    { type: Deposit, transferId: undefined, kind: "earmark" },
    { type: Deposit, transferId: "move-1", kind: "transferIn" },
    { type: Expense, transferId: undefined, kind: "purchase" },
    { type: Expense, transferId: "move-1", kind: "transferOut" },
  ])(
    "reads a $type with transfer id $transferId as $kind",
    ({ type, transferId, kind }) => {
      expect(
        goalLinkOf(makeTransaction({ goalId: "bike", transferId, type }))?.kind,
      ).toBe(kind);
    },
  );

  it("is undefined for a transaction that names no goal", () => {
    expect(goalLinkOf(makeTransaction({ type: Deposit }))).toBeUndefined();
  });
});
