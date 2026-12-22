import { describe, expect, it } from "vitest";

import {
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
  firebaseToBudgetLedgerTransaction,
  investedChangeOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";

// An investment move (#1137): a $0 deposit with its investedChange.

const move = {
  amount: 0,
  createdAt: new Date("2026-12-15T18:04:05.123Z"),
  date: "2026-12-15",
  description: "Moved to investments",
  investedChange: 800,
  kind: "investmentMove" as const,
  order: "V",
  type: BudgetLedgerTransactionType.Deposit,
};

function makeRecord(overrides: Record<string, unknown> = {}) {
  return {
    amount: 0,
    createdAt: "2026-12-15T09:30:00.250Z",
    date: "2026-12-15",
    description: "Moved to cash",
    investedChange: -300,
    kind: "investmentMove",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

describe("an investment move's stored shape", () => {
  it("stores its change to the invested balance", () => {
    expect(budgetLedgerTransactionToFirebase(move).investedChange).toBe(800);
  });

  it("drops the change from any other transaction", () => {
    const result = budgetLedgerTransactionToFirebase({
      ...move,
      kind: "oneOff",
    });
    expect("investedChange" in result).toBe(false);
  });

  it("reads its change back", () => {
    expect(
      firebaseToBudgetLedgerTransaction("m", "l", makeRecord()).investedChange,
    ).toBe(-300);
  });

  it("drops a stored change from an expense", () => {
    const result = firebaseToBudgetLedgerTransaction(
      "m",
      "l",
      makeRecord({ type: BudgetLedgerTransactionType.Expense }),
    );
    expect("investedChange" in result).toBe(false);
  });

  it("reads a change that isn't a number as none", () => {
    const result = firebaseToBudgetLedgerTransaction(
      "m",
      "l",
      makeRecord({ investedChange: "lots" }),
    );
    expect(investedChangeOf(result)).toBe(0);
  });
});

describe("investedChangeOf", () => {
  it("is 0 for a transaction that isn't a move", () => {
    expect(investedChangeOf({ investedChange: 800, kind: "oneOff" })).toBe(0);
  });

  it("rounds to the cent", () => {
    expect(
      investedChangeOf({ investedChange: 10.004, kind: "investmentMove" }),
    ).toBe(10);
  });
});
