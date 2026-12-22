import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { calculateLedgerPeriodChange } from "@/lib/reconciliation/ledger-period-change";

// A ledger may start with negative cash: money already owed (#1155).

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 100,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    date: "2026-12-10",
    description: "Paycheck",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

function makeStart(cash: number, invested = 0): BudgetLedgerTransaction {
  return makeTransaction({
    amount: cash + invested,
    date: "2026-12-01",
    description: "Starting balance",
    id: "start",
    kind: "startingBalance",
    order: "M",
    ...(invested > 0 ? { investedAmount: invested } : {}),
  });
}

const uncapped = { cashCap: undefined };
const capped = { cashCap: 1000 };

describe("a negative starting cash balance", () => {
  it("leaves the ledger's cash negative", () => {
    expect(
      calculateLedgerBalance({
        ledger: uncapped,
        transactions: [makeStart(-250)],
      }),
    ).toEqual({ cashBalance: -250, investmentBalance: 0 });
  });

  it("keeps a starting invested part invested", () => {
    expect(
      calculateLedgerBalance({
        ledger: uncapped,
        transactions: [makeStart(-250, 400)],
      }),
    ).toEqual({ cashBalance: -250, investmentBalance: 400 });
  });

  it("keeps the invested part when it cancels the cash exactly", () => {
    expect(
      calculateLedgerBalance({
        ledger: uncapped,
        transactions: [makeStart(-1000, 1000)],
      }),
    ).toEqual({ cashBalance: -1000, investmentBalance: 1000 });
  });

  it("fills the deficit from a later deposit before investing any", () => {
    expect(
      calculateLedgerBalance({
        ledger: { cashCap: 0 },
        transactions: [
          makeStart(-250, 400),
          makeTransaction({ amount: 300, date: "2026-12-10" }),
        ],
      }),
    ).toEqual({ cashBalance: 0, investmentBalance: 450 });
  });

  it("fills the deficit and then the cash cap before investing", () => {
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [
          makeStart(-250),
          makeTransaction({ amount: 1500, date: "2026-12-10" }),
        ],
      }),
    ).toEqual({ cashBalance: 1000, investmentBalance: 250 });
  });

  it("deepens the deficit with a later expense when nothing is invested", () => {
    expect(
      calculateLedgerBalance({
        ledger: uncapped,
        transactions: [
          makeStart(-250),
          makeTransaction({
            amount: 50,
            date: "2026-12-10",
            type: BudgetLedgerTransactionType.Expense,
          }),
        ],
      }),
    ).toEqual({ cashBalance: -300, investmentBalance: 0 });
  });

  it("splits a same-day deposit that cancels the deficit at the cap", () => {
    expect(
      calculateLedgerBalance({
        ledger: { cashCap: 100 },
        transactions: [
          makeStart(-250),
          makeTransaction({ amount: 250, date: "2026-12-01" }),
        ],
      }),
    ).toEqual({ cashBalance: 0, investmentBalance: 0 });
  });

  it("changes nothing this month", () => {
    const change = calculateLedgerPeriodChange({
      ledger: uncapped,
      inPeriod: (date) => date >= "2026-12-01",
      transactions: [makeStart(-250, 400)],
    });
    expect(change).toEqual({ cashChange: 0, investmentChange: 0 });
  });
});
