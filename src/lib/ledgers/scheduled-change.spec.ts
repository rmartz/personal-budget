import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { scheduledChange } from "@/lib/ledgers/scheduled-change";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 1500,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    date: "2026-12-01",
    description: "Paycheck",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

const ledger = { cashCap: 1000 };
const postedThrough = "2026-12-28";
const paycheck = makeTransaction();

describe("scheduledChange", () => {
  it("is undefined while nothing is scheduled", () => {
    expect(
      scheduledChange({ ledger, postedThrough, transactions: [paycheck] }),
    ).toBeUndefined();
  });

  it("is what a scheduled deposit adds", () => {
    const later = makeTransaction({
      amount: 200,
      date: "2027-01-01",
      id: "tx-2",
    });
    expect(
      scheduledChange({
        ledger,
        postedThrough,
        transactions: [paycheck, later],
      }),
    ).toBe(200);
  });

  it("is undefined when only a move between cash and investments is scheduled", () => {
    const move = makeTransaction({
      amount: 0,
      date: "2027-01-01",
      id: "move",
      investedChange: 300,
      kind: "investmentMove",
    });
    expect(
      scheduledChange({
        ledger,
        postedThrough,
        transactions: [paycheck, move],
      }),
    ).toBeUndefined();
  });

  it("is negative when the scheduled transactions take more than they add", () => {
    const deposit = makeTransaction({
      amount: 80,
      date: "2027-01-01",
      id: "tx-2",
    });
    const expense = makeTransaction({
      amount: 200,
      date: "2027-01-02",
      description: "Tires",
      id: "tx-3",
      type: BudgetLedgerTransactionType.Expense,
    });
    expect(
      scheduledChange({
        ledger,
        postedThrough,
        transactions: [paycheck, deposit, expense],
      }),
    ).toBe(-120);
  });
});
