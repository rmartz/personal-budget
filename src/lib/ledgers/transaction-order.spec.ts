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
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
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

  it("keeps an expense entered before a same-day deposit first", () => {
    expect(
      order([
        makeTransaction({
          id: "-Nb",
          createdAt: new Date("2026-12-03T18:00:00.500Z"),
        }),
        makeTransaction({
          id: "-Nz",
          type: BudgetLedgerTransactionType.Expense,
          createdAt: new Date("2026-12-03T18:00:00.499Z"),
        }),
      ]),
    ).toEqual(["-Nz", "-Nb"]);
  });

  it("puts a transaction backdated to a day at the end of that day", () => {
    expect(
      order([
        makeTransaction({
          id: "-Na",
          date: "2026-12-03",
          createdAt: new Date("2026-12-03T10:00:00.000Z"),
        }),
        makeTransaction({
          id: "-Nb",
          date: "2026-12-04",
          createdAt: new Date("2026-12-04T10:00:00.000Z"),
        }),
        makeTransaction({
          id: "-Nc",
          date: "2026-12-03",
          createdAt: new Date("2026-12-05T10:00:00.000Z"),
        }),
      ]),
    ).toEqual(["-Na", "-Nc", "-Nb"]);
  });

  it("sorts transactions entered at the same instant the same way every time", () => {
    const createdAt = new Date("2026-12-03T18:00:00.000Z");
    const first = makeTransaction({ id: "-Nb", createdAt });
    const second = makeTransaction({
      id: "-Na",
      type: BudgetLedgerTransactionType.Expense,
      createdAt,
    });
    expect([order([first, second]), order([second, first])]).toEqual([
      ["-Na", "-Nb"],
      ["-Na", "-Nb"],
    ]);
  });
});
