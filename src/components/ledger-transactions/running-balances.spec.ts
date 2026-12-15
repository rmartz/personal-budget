import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";

import { computeRunningBalances } from "./running-balances";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 100,
    createdAt: new Date("2026-12-02T12:00:00.000Z"),
    date: "2026-12-02",
    description: "deposit",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

// Spend $25 from an empty ledger, then deposit $100 the next day (#715).
const overspent = [
  makeTransaction({
    amount: 25,
    date: "2026-12-01",
    description: "groceries",
    id: "tx-expense",
    type: BudgetLedgerTransactionType.Expense,
  }),
  makeTransaction(),
];

describe("computeRunningBalances", () => {
  it("shows a negative balance after overspending", () => {
    expect(computeRunningBalances(overspent)[0]?.runningBalance).toBe(-25);
  });

  it("ends on the ledger's total balance", () => {
    const { cashBalance, investmentBalance } = calculateLedgerBalance({
      cashCap: undefined,
      transactions: overspent,
    });
    expect(computeRunningBalances(overspent).at(-1)?.runningBalance).toBe(
      cashBalance + investmentBalance,
    );
  });

  it("shows the balance only on each day's last row", () => {
    const rows = computeRunningBalances([
      ...overspent,
      makeTransaction({
        amount: 40,
        id: "tx-later",
        order: "l",
        type: BudgetLedgerTransactionType.Expense,
      }),
    ]);
    expect(rows.map((tx) => [tx.id, tx.runningBalance])).toEqual([
      ["tx-expense", -25],
      ["tx-1", undefined],
      ["tx-later", 35],
    ]);
  });
});
