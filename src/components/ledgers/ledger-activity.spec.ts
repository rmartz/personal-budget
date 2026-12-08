import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

import { latestActivityByLedger } from "./ledger-activity";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: new Date("2026-11-01T12:00:00Z"),
    amount: 42,
    description: "Paycheck",
    ...overrides,
  };
}

describe("latestActivityByLedger", () => {
  it("returns no entries when there are no transactions", () => {
    expect(latestActivityByLedger([])).toEqual({});
  });

  it("picks the most recent transaction per ledger regardless of order", () => {
    const newest = new Date("2026-12-05T12:00:00Z");
    const result = latestActivityByLedger([
      makeTransaction({ id: "a", date: new Date("2026-11-01T12:00:00Z") }),
      makeTransaction({ id: "b", date: newest, amount: 75 }),
      makeTransaction({ id: "c", date: new Date("2026-11-20T12:00:00Z") }),
    ]);
    expect(result["ledger-1"]).toEqual({ date: newest, amount: 75 });
  });

  it("signs an expense negative", () => {
    const result = latestActivityByLedger([
      makeTransaction({
        type: BudgetLedgerTransactionType.Expense,
        amount: 19.5,
      }),
    ]);
    expect(result["ledger-1"]?.amount).toBe(-19.5);
  });

  it("keeps each ledger's activity separate", () => {
    const result = latestActivityByLedger([
      makeTransaction({ ledgerId: "ledger-1", amount: 10 }),
      makeTransaction({ ledgerId: "ledger-2", amount: 20 }),
    ]);
    expect(Object.keys(result).sort()).toEqual(["ledger-1", "ledger-2"]);
  });
});
