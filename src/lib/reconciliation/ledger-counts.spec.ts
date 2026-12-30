import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { ledgerCounts } from "@/lib/reconciliation/ledger-counts";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 500,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    date: "2026-12-20",
    description: "Sample",
    id: "scheduled",
    ledgerId: "home",
    order: "V",
    type: Deposit,
    ...overrides,
  };
}

/** What is scheduled on December 10, with everything by then counted. */
const totalOf = (transactions: BudgetLedgerTransaction[], cashCap?: number) =>
  ledgerCounts({
    billPaymentIds: new Set(),
    bounds: { end: "2027-01-01", start: "2026-12-01" },
    ledgers: [{ cashCap, id: "home", name: "Home" }],
    postedThrough: "2026-12-10",
    transactions,
  }).scheduledDeposits;

describe("ledgerCounts — scheduled deposits", () => {
  it("counts the part over a cash cap, which is to invest", () => {
    expect(totalOf([makeTransaction()], 200)).toBe(500);
  });

  it("leaves out what only brings an overspent Ledger back to $0", () => {
    const spent = makeTransaction({
      amount: 300,
      date: "2026-12-05",
      id: "spent",
      type: Expense,
    });
    expect(totalOf([spent, makeTransaction()])).toBe(200);
  });

  it("counts a starting balance's cash but not what came in invested", () => {
    expect(
      totalOf([
        makeTransaction({
          investedAmount: 400,
          kind: "startingBalance",
        }),
      ]),
    ).toBe(100);
  });

  it("leaves out a transfer from another Ledger", () => {
    expect(totalOf([makeTransaction({ transferId: "move" })])).toBe(0);
  });

  it("leaves out a deposit after the month and one in no Ledger", () => {
    expect(
      totalOf([
        makeTransaction({ date: "2027-01-01" }),
        makeTransaction({ id: "orphan", ledgerId: "gone" }),
      ]),
    ).toBe(0);
  });
});
