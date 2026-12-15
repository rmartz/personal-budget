import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

import { compareLedgerTransactions } from "./transaction-order";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "-Na",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-03",
    amount: 100,
    description: "deposit",
    ...overrides,
  };
}

const order = (transactions: BudgetLedgerTransaction[]) =>
  [...transactions].sort(compareLedgerTransactions).map((tx) => tx.id);

describe("compareLedgerTransactions", () => {
  it("orders by calendar day first", () => {
    expect(
      order([
        makeTransaction({ id: "-Na", date: "2026-12-10" }),
        makeTransaction({ id: "-Nb", date: "2026-12-09" }),
      ]),
    ).toEqual(["-Nb", "-Na"]);
  });

  it("puts a same-day deposit before an expense entered earlier", () => {
    expect(
      order([
        makeTransaction({
          id: "-Na",
          type: BudgetLedgerTransactionType.Expense,
        }),
        makeTransaction({ id: "-Nb" }),
      ]),
    ).toEqual(["-Nb", "-Na"]);
  });

  it("keeps same-day transactions of one type in entry order", () => {
    expect(
      order([
        makeTransaction({ id: "-Nc" }),
        makeTransaction({ id: "-Na" }),
        makeTransaction({ id: "-Nb" }),
      ]),
    ).toEqual(["-Na", "-Nb", "-Nc"]);
  });
});
