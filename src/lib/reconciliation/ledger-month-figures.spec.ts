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
  start: "2026-12-01",
  end: "2027-01-01",
};

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-05",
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
  it("returns the month's first day as the start", () => {
    expect(monthBounds("2026-12")?.start).toBe("2026-12-01");
  });

  it("returns the next month's first day as the end", () => {
    expect(monthBounds("2026-11")?.end).toBe("2026-12-01");
  });

  it("rolls December's end into the next year", () => {
    expect(monthBounds("2026-12")?.end).toBe("2027-01-01");
  });

  it("keeps a year before 100 instead of mapping it to the 1900s", () => {
    expect(monthBounds("0026-12")?.end).toBe("0027-01-01");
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
            date: "2026-11-10",
            amount: 1200,
          }),
          makeTransaction({ id: "b", amount: 300 }),
        ],
      }),
    );
    expect([figures.cashBalance, figures.investmentBalance]).toEqual([
      1000, 500,
    ]);
  });

  it("moves the investment portion by exactly the month's target", () => {
    const transactions = [
      makeTransaction({
        id: "a",
        date: "2026-11-30",
        amount: 1300,
      }),
      makeTransaction({
        id: "b",
        type: BudgetLedgerTransactionType.Expense,
        date: "2026-12-01",
        amount: 1450,
      }),
      makeTransaction({
        id: "c",
        date: "2026-12-31",
        amount: 1600,
      }),
    ];
    const november = calculateLedgerMonthFigures(
      makeInput({ bounds: monthBounds("2026-11")!, transactions }),
    );
    const december = calculateLedgerMonthFigures(makeInput({ transactions }));
    expect(december.investmentBalance - november.investmentBalance).toBe(
      december.monthlyInvestmentTarget,
    );
  });

  it("carries the ledger's identity and cash cap onto the result", () => {
    const figures = calculateLedgerMonthFigures(makeInput());
    expect([figures.ledgerId, figures.ledgerName, figures.cashCap]).toEqual([
      "ledger-1",
      "Primary",
      1000,
    ]);
  });

  it("ignores transactions dated after the month", () => {
    const figures = calculateLedgerMonthFigures(
      makeInput({
        transactions: [
          makeTransaction({
            date: "2027-01-01",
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
            date: "2026-11-10",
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

  it("counts a transaction on the month's first day as in the month", () => {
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

describe("calculateLedgerMonthFigures — month boundaries", () => {
  function decemberTarget(
    type: BudgetLedgerTransactionType,
    date: string,
  ): number {
    // Opening balance fills cash and invests 500, so an expense of 1500
    // draws 500 from the investment portion.
    return calculateLedgerMonthFigures(
      makeInput({
        transactions: [
          makeTransaction({
            id: "opening",
            date: "2026-10-01",
            amount: 1500,
          }),
          makeTransaction({ id: "tx", type, date, amount: 1500 }),
        ],
      }),
    ).monthlyInvestmentTarget;
  }

  it.each([
    ["deposit", BudgetLedgerTransactionType.Deposit, "2026-12-01", 1500],
    ["expense", BudgetLedgerTransactionType.Expense, "2026-12-01", -500],
    ["deposit", BudgetLedgerTransactionType.Deposit, "2026-12-31", 1500],
    ["expense", BudgetLedgerTransactionType.Expense, "2026-12-31", -500],
  ] as const)(
    "counts a %s dated %s in the month",
    (_label, type, date, expected) => {
      expect(decemberTarget(type, date)).toBe(expected);
    },
  );

  it.each(["2026-11-30", "2027-01-01"])(
    "leaves out an expense dated %s",
    (date) => {
      expect(decemberTarget(BudgetLedgerTransactionType.Expense, date)).toBe(0);
    },
  );

  it("counts the same days in a timezone behind UTC", () => {
    const originalTZ = process.env["TZ"];
    process.env["TZ"] = "America/Los_Angeles";
    try {
      expect(
        decemberTarget(BudgetLedgerTransactionType.Expense, "2026-12-01"),
      ).toBe(-500);
    } finally {
      if (originalTZ === undefined) delete process.env["TZ"];
      else process.env["TZ"] = originalTZ;
    }
  });
});
