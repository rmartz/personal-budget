import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { goalLinkKind, isGoalPurchase } from "@/lib/ledgers/goal-purchase";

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

describe("isGoalPurchase", () => {
  it("treats an expense that names a goal as a goal purchase", () => {
    expect(isGoalPurchase(makeTransaction({ goalId: "goal-bike" }))).toBe(true);
  });

  it("treats an expense without a goal as other spending", () => {
    expect(isGoalPurchase(makeTransaction({}))).toBe(false);
  });

  it("never treats a deposit as a goal purchase, even one naming a goal", () => {
    expect(
      isGoalPurchase(
        makeTransaction({
          goalId: "goal-bike",
          type: BudgetLedgerTransactionType.Deposit,
        }),
      ),
    ).toBe(false);
  });
});

describe("goalLinkKind", () => {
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
        goalLinkKind(makeTransaction({ goalId: "bike", transferId, type })),
      ).toBe(kind);
    },
  );

  it("is undefined for a transaction that names no goal", () => {
    expect(goalLinkKind(makeTransaction({ type: Deposit }))).toBeUndefined();
  });
});
