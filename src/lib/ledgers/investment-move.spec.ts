import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  investedChangeFor,
  investmentMoveLimit,
  investmentMoveOf,
  isMoreThanAvailable,
  isValidInvestmentMoveAmount,
} from "@/lib/ledgers/investment-move";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 1500,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    date: "2026-12-01",
    description: "Paycheck",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

// $1,500 in on the 1st with a $1,000 cap: $1,000 cash, $500 invested.
const ledger = { cashCap: 1000 };
const paycheck = makeTransaction();

// The owner's UAT case (#1137): a ledger started on the 22nd with $2,000
// cash and $5,000 invested, then $2,000 of cash moved into investments that
// day, leaves $7,000 invested to move back.
const firstDay = makeTransaction({
  amount: 7000,
  date: "2026-12-22",
  description: "Starting balance",
  id: "start",
  investedAmount: 5000,
  kind: "startingBalance",
  order: "M",
});
const movedIn = makeTransaction({
  amount: 0,
  date: "2026-12-22",
  id: "in",
  investedChange: 2000,
  kind: "investmentMove",
});

describe("investmentMoveLimit on a ledger's first day", () => {
  it("lets its starting balance's investments move back to cash", () => {
    expect(
      investmentMoveLimit(
        { cashCap: 2000 },
        [firstDay],
        "2026-12-22",
        "toCash",
      ),
    ).toBe(5000);
  });

  it("counts a move into investments made the same day", () => {
    expect(
      investmentMoveLimit(
        { cashCap: 2000 },
        [firstDay, movedIn],
        "2026-12-22",
        "toCash",
      ),
    ).toBe(7000);
  });
});

describe("investmentMoveLimit", () => {
  it.each([
    ["toInvestments", 1000],
    ["toCash", 500],
  ] as const)("lets %s move what the source holds", (direction, limit) => {
    expect(
      investmentMoveLimit(ledger, [paycheck], "2026-12-05", direction),
    ).toBe(limit);
  });

  it("counts only the transactions on or before the date", () => {
    const later = makeTransaction({ amount: 400, date: "2026-12-20", id: "b" });
    expect(
      investmentMoveLimit(ledger, [paycheck, later], "2026-12-05", "toCash"),
    ).toBe(500);
  });

  it("leaves a later move the same way what it needs", () => {
    const laterMove = makeTransaction({
      amount: 0,
      date: "2026-12-20",
      id: "later",
      investedChange: -400,
      kind: "investmentMove",
    });
    expect(
      investmentMoveLimit(
        ledger,
        [paycheck, laterMove],
        "2026-12-05",
        "toCash",
      ),
    ).toBe(100);
  });

  it("isn't limited by spending after it", () => {
    const rent = makeTransaction({
      amount: 900,
      date: "2026-12-20",
      id: "rent",
      type: BudgetLedgerTransactionType.Expense,
    });
    expect(
      investmentMoveLimit(
        ledger,
        [paycheck, rent],
        "2026-12-05",
        "toInvestments",
      ),
    ).toBe(1000);
  });

  it("moves back to cash from the day's opening investments", () => {
    // The day's own $2,000 expense would otherwise draw the investments down.
    const rent = makeTransaction({
      amount: 2000,
      date: "2026-12-05",
      id: "rent",
      type: BudgetLedgerTransactionType.Expense,
    });
    expect(
      investmentMoveLimit(ledger, [paycheck, rent], "2026-12-05", "toCash"),
    ).toBe(500);
  });

  it("has nothing to move from overspent cash", () => {
    const rent = makeTransaction({
      amount: 2000,
      id: "rent",
      type: BudgetLedgerTransactionType.Expense,
    });
    expect(
      investmentMoveLimit(
        ledger,
        [paycheck, rent],
        "2026-12-05",
        "toInvestments",
      ),
    ).toBe(0);
  });
});

describe("isValidInvestmentMoveAmount", () => {
  it.each([0, -5, 0.001])("refuses %d", (amount) => {
    expect(isValidInvestmentMoveAmount(amount)).toBe(false);
  });

  it("accepts a cent", () => {
    expect(isValidInvestmentMoveAmount(0.01)).toBe(true);
  });
});

describe("isMoreThanAvailable", () => {
  it("is true a cent past what is available", () => {
    expect(isMoreThanAvailable(500.01, 500)).toBe(true);
  });

  it("is false for everything that is available", () => {
    expect(isMoreThanAvailable(500, 500)).toBe(false);
  });
});

describe("investedChangeFor", () => {
  it.each([
    ["toInvestments", 250],
    ["toCash", -250],
  ] as const)("stores %s as %d", (direction, change) => {
    expect(investedChangeFor({ amount: 250, direction })).toBe(change);
  });
});

describe("investmentMoveOf", () => {
  const saved = {
    date: "2026-12-12",
    description: "Rebalance",
  };

  it("reads a move back to cash from a negative invested change", () => {
    expect(investmentMoveOf({ ...saved, investedChange: -750.5 })).toEqual({
      amount: 750.5,
      date: "2026-12-12",
      description: "Rebalance",
      direction: "toCash",
    });
  });

  it("reads a move into investments from a positive invested change", () => {
    expect(investmentMoveOf({ ...saved, investedChange: 320 })).toEqual({
      amount: 320,
      date: "2026-12-12",
      description: "Rebalance",
      direction: "toInvestments",
    });
  });
});
