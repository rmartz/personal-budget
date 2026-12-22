import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { totalAfterScheduled } from "@/lib/ledgers/after-scheduled";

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

describe("totalAfterScheduled", () => {
  it("is undefined while nothing is scheduled", () => {
    expect(
      totalAfterScheduled({ ledger, postedThrough, transactions: [paycheck] }),
    ).toBeUndefined();
  });

  it("is the total once a scheduled deposit has posted", () => {
    const later = makeTransaction({
      amount: 200,
      date: "2027-01-01",
      id: "tx-2",
    });
    expect(
      totalAfterScheduled({
        ledger,
        postedThrough,
        transactions: [paycheck, later],
      }),
    ).toBe(1700);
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
      totalAfterScheduled({
        ledger,
        postedThrough,
        transactions: [paycheck, move],
      }),
    ).toBeUndefined();
  });
});
