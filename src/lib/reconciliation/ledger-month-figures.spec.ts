import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

import {
  calculateLedgerMonthFigures,
  type LedgerMonthFiguresInput,
  monthBounds,
} from "./ledger-month-figures";

const DECEMBER = {
  start: new Date("2026-12-01T00:00:00.000Z"),
  end: new Date("2027-01-01T00:00:00.000Z"),
};

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: new Date("2026-12-05T00:00:00.000Z"),
    amount: 100,
    description: "deposit",
    ...overrides,
  };
}

function makeInput(
  overrides: Partial<LedgerMonthFiguresInput> = {},
): LedgerMonthFiguresInput {
  return {
    bounds: DECEMBER,
    ledger: { id: "ledger-1", name: "Primary", cashCap: 1000 },
    transactions: [],
    ...overrides,
  };
}

describe("monthBounds", () => {
  it("returns the UTC start of the month", () => {
    expect(monthBounds("2026-12")?.start.toISOString()).toBe(
      "2026-12-01T00:00:00.000Z",
    );
  });

  it("returns the UTC start of the next month as the end", () => {
    expect(monthBounds("2026-12")?.end.toISOString()).toBe(
      "2027-01-01T00:00:00.000Z",
    );
  });

  it.each(["2026-13", "2026-1", "26-01", "2026-00", "december", ""])(
    "rejects %j",
    (month) => {
      expect(monthBounds(month)).toBeUndefined();
    },
  );
});

describe("calculateLedgerMonthFigures — balances", () => {
  it("reports the end-of-month cash and investment portions", () => {
    const figures = calculateLedgerMonthFigures(
      makeInput({
        transactions: [
          makeTransaction({
            id: "a",
            date: new Date("2026-11-10T00:00:00.000Z"),
            amount: 1200,
          }),
          makeTransaction({ id: "b", amount: 300 }),
        ],
      }),
    );
    expect(figures).toEqual({
      cashBalance: 1000,
      cashCap: 1000,
      investmentBalance: 500,
      ledgerId: "ledger-1",
      ledgerName: "Primary",
      monthlyInvestmentTarget: 300,
    });
  });

  it("ignores transactions dated after the month", () => {
    const figures = calculateLedgerMonthFigures(
      makeInput({
        transactions: [
          makeTransaction({
            date: new Date("2027-01-01T00:00:00.000Z"),
            amount: 1500,
          }),
        ],
      }),
    );
    expect(figures.investmentBalance).toBe(0);
  });
});

describe("calculateLedgerMonthFigures — monthly investment target", () => {
  it("counts only the month's change in the investment portion", () => {
    const figures = calculateLedgerMonthFigures(
      makeInput({
        transactions: [
          makeTransaction({
            id: "a",
            date: new Date("2026-11-10T00:00:00.000Z"),
            amount: 1700,
          }),
          makeTransaction({
            id: "b",
            type: BudgetLedgerTransactionType.Expense,
            amount: 1250,
          }),
        ],
      }),
    );
    expect(figures.monthlyInvestmentTarget).toBe(-250);
  });

  it("counts a transaction at the first instant of the month as in the month", () => {
    const figures = calculateLedgerMonthFigures(
      makeInput({
        transactions: [makeTransaction({ date: DECEMBER.start, amount: 1400 })],
      }),
    );
    expect(figures.monthlyInvestmentTarget).toBe(400);
  });

  it("treats a ledger with no cash cap as all cash", () => {
    const figures = calculateLedgerMonthFigures(
      makeInput({
        ledger: { id: "ledger-1", name: "Emergency" },
        transactions: [makeTransaction({ amount: 5000 })],
      }),
    );
    expect(figures.monthlyInvestmentTarget).toBe(0);
  });
});
