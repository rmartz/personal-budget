import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  calculateLedgerBalance,
  isInvestmentNegative,
} from "@/lib/reconciliation/ledger-balance";
import { calculateLedgerPeriodChange } from "@/lib/reconciliation/ledger-period-change";
import { calculateMonthlyInvestmentTarget } from "@/lib/reconciliation/monthly-investment-target";

// A move between a ledger's cash and its investments (#1137).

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

function makeMove(investedChange: number, date = "2026-12-15") {
  return makeTransaction({
    amount: 0,
    date,
    description: "Moved",
    id: `move-${String(investedChange)}`,
    investedChange,
    kind: "investmentMove",
  });
}

// $2,000 of cash, held above a $1,000 cap (#1136), and $500 invested.
const start = makeTransaction({
  amount: 2500,
  date: "2026-12-01",
  description: "Starting balance",
  id: "start",
  investedAmount: 500,
  kind: "startingBalance",
  order: "M",
});
const capped = { cashCap: 1000 };

function balanceWith(...moves: BudgetLedgerTransaction[]) {
  return calculateLedgerBalance({
    ledger: capped,
    transactions: [start, ...moves],
  });
}

describe("an investment move", () => {
  it("moves cash into investments", () => {
    expect(balanceWith(makeMove(800))).toEqual({
      cashBalance: 1200,
      investmentBalance: 1300,
    });
  });

  it("moves investments back into cash, past the cap", () => {
    expect(balanceWith(makeMove(-300))).toEqual({
      cashBalance: 2300,
      investmentBalance: 200,
    });
  });

  it("takes investments below zero when it moves back more than they hold", () => {
    expect(balanceWith(makeMove(-900))).toEqual({
      cashBalance: 2900,
      investmentBalance: -400,
    });
  });

  it("takes cash below zero when it moves in more than cash holds", () => {
    expect(balanceWith(makeMove(2500))).toEqual({
      cashBalance: -500,
      investmentBalance: 3000,
    });
  });

  it("settles after the rest of its day", () => {
    // Settled first, the move would empty cash and the deposit would refill
    // it; settled last, the deposit finds cash above the cap and is invested.
    const deposit = makeTransaction({ amount: 400, date: "2026-12-15" });
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [start, makeMove(2000), deposit],
      }),
    ).toEqual({ cashBalance: 0, investmentBalance: 2900 });
  });

  it("raises cash for the day's spending before it settles", () => {
    // Sold to pay a bill: the sale covers the bill, and nothing more is sold.
    const bill = makeTransaction({
      amount: 2400,
      date: "2026-12-15",
      id: "bill",
      type: BudgetLedgerTransactionType.Expense,
    });
    expect(
      calculateLedgerBalance({
        ledger: capped,
        transactions: [start, makeMove(-400), bill],
      }),
    ).toEqual({ cashBalance: 0, investmentBalance: 100 });
  });

  it("leaves later deposits to fill cash to the cap", () => {
    const deposit = makeTransaction({ amount: 400, date: "2026-12-20" });
    expect(balanceWith(makeMove(1700), deposit)).toEqual({
      cashBalance: 700,
      investmentBalance: 2200,
    });
  });

  it("counts toward the month's investment target as a buy", () => {
    expect(
      calculateMonthlyInvestmentTarget({
        ledger: capped,
        startingCashBalance: 2000,
        startingInvestmentBalance: 500,
        transactions: [makeMove(800)],
      }).netInvestmentTarget,
    ).toBe(800);
  });

  it("changes the month's split but not its total", () => {
    expect(
      calculateLedgerPeriodChange({
        inPeriod: (day) => day.startsWith("2026-12"),
        ledger: capped,
        transactions: [start, makeMove(-300)],
      }),
    ).toEqual({ cashChange: 300, investmentChange: -300 });
  });

  it("moves a starting balance's investments back to cash on its own day", () => {
    expect(balanceWith(makeMove(-500, "2026-12-01"))).toEqual({
      cashBalance: 2500,
      investmentBalance: 0,
    });
  });

  it("nets a day's moves in and back against each other", () => {
    expect(
      balanceWith(makeMove(2000, "2026-12-01"), makeMove(-2500, "2026-12-01")),
    ).toEqual({ cashBalance: 2500, investmentBalance: 0 });
  });
});

describe("isInvestmentNegative", () => {
  it("is true a cent below zero", () => {
    expect(isInvestmentNegative(-0.01)).toBe(true);
  });

  it("is false for float dust below zero", () => {
    expect(isInvestmentNegative(-0.001)).toBe(false);
  });
});
