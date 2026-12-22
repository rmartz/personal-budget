import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { calculateLedgerPeriodChange } from "@/lib/reconciliation/ledger-period-change";
import { calculateMonthlyInvestmentTarget } from "@/lib/reconciliation/monthly-investment-target";

// Cash a ledger already holds above its cash cap stays cash (#1136).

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

// $2,000 of cash, with a $1,000 cash cap.
const start = makeTransaction({
  amount: 2000,
  date: "2026-12-01",
  description: "Starting balance",
  id: "start",
  kind: "startingBalance",
  order: "M",
});
const capped = { cashCap: 1000 };

describe("a starting balance above the cash cap", () => {
  it("stays all cash", () => {
    expect(
      calculateLedgerBalance({ ledger: capped, transactions: [start] }),
    ).toEqual({ cashBalance: 2000, investmentBalance: 0 });
  });

  it("asks for no buy on Reconcile", () => {
    expect(
      calculateMonthlyInvestmentTarget({
        ledger: capped,
        startingCashBalance: 0,
        startingInvestmentBalance: 0,
        transactions: [start],
      }).netInvestmentTarget,
    ).toBe(0);
  });

  it("changes nothing this month", () => {
    const change = calculateLedgerPeriodChange({
      ledger: capped,
      inPeriod: (date) => date >= "2026-12-01",
      transactions: [start],
    });
    expect(change).toEqual({ cashChange: 0, investmentChange: 0 });
  });

  it("sends a later deposit to investments", () => {
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [start, makeTransaction({ amount: 300 })],
      }),
    ).toEqual({ cashBalance: 2000, investmentBalance: 300 });
  });

  it("is drawn down by spending", () => {
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [
          start,
          makeTransaction({
            amount: 400,
            type: BudgetLedgerTransactionType.Expense,
          }),
        ],
      }),
    ).toEqual({ cashBalance: 1600, investmentBalance: 0 });
  });

  it("is never rebuilt above the cap once spent below it", () => {
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [
          start,
          makeTransaction({
            amount: 1500,
            type: BudgetLedgerTransactionType.Expense,
          }),
          makeTransaction({ amount: 900, date: "2026-12-20", id: "tx-2" }),
        ],
      }),
    ).toEqual({ cashBalance: 1000, investmentBalance: 400 });
  });

  it("pays a same-day expense from its cash", () => {
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [
          start,
          makeTransaction({
            amount: 300,
            date: "2026-12-01",
            type: BudgetLedgerTransactionType.Expense,
          }),
        ],
      }),
    ).toEqual({ cashBalance: 1700, investmentBalance: 0 });
  });
});

describe("a cash cap lowered below the cash held", () => {
  const lowered = {
    cashCap: 500,
    priorSettings: { "2026-12-15": { cashCap: 2000 } },
  };

  it("leaves the cash held as cash", () => {
    expect(
      calculateLedgerBalance({
        ledger: lowered,
        transactions: [makeTransaction({ amount: 1500 })],
      }),
    ).toEqual({ cashBalance: 1500, investmentBalance: 0 });
  });

  it("sends a deposit after the change to investments", () => {
    expect(
      calculateLedgerBalance({
        ledger: lowered,
        transactions: [
          makeTransaction({ amount: 1500 }),
          makeTransaction({ amount: 200, date: "2026-12-20", id: "tx-2" }),
        ],
      }),
    ).toEqual({ cashBalance: 1500, investmentBalance: 200 });
  });
});
