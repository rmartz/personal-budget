import { describe, expect, it, vi } from "vitest";

import {
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
  firebaseToBudgetLedgerTransaction,
} from "./budget-ledger-transactions";

describe("budgetLedgerTransactionToFirebase", () => {
  it("stores the calendar day as written", () => {
    const result = budgetLedgerTransactionToFirebase({
      type: BudgetLedgerTransactionType.Deposit,
      date: "2024-03-15",
      amount: 100,
      description: "Test deposit",
    });
    expect(result.date).toBe("2024-03-15");
  });

  it("preserves enum value", () => {
    const result = budgetLedgerTransactionToFirebase({
      type: BudgetLedgerTransactionType.Expense,
      date: "2024-03-15",
      amount: 50,
      description: "Test expense",
    });
    expect(result.type).toBe("expense");
  });

  it("stores the picked day unchanged on a New York evening", () => {
    const originalTZ = process.env["TZ"];
    process.env["TZ"] = "America/New_York";
    // 9pm on Dec 15 in New York, already Dec 16 in UTC.
    vi.useFakeTimers({
      toFake: ["Date"],
      now: new Date("2026-12-16T02:00:00Z"),
    });
    try {
      const result = budgetLedgerTransactionToFirebase({
        type: BudgetLedgerTransactionType.Deposit,
        date: "2026-12-15",
        amount: 100,
        description: "Paycheck",
      });
      expect(result.date).toBe("2026-12-15");
    } finally {
      vi.useRealTimers();
      if (originalTZ === undefined) delete process.env["TZ"];
      else process.env["TZ"] = originalTZ;
    }
  });

  it("throws on a date that is not a calendar day", () => {
    expect(() =>
      budgetLedgerTransactionToFirebase({
        type: BudgetLedgerTransactionType.Deposit,
        date: "",
        amount: 100,
        description: "Test deposit",
      }),
    ).toThrow();
  });
});

describe("firebaseToBudgetLedgerTransaction", () => {
  it("sets id and ledgerId from parameters", () => {
    const result = firebaseToBudgetLedgerTransaction("txn-1", "ledger-1", {
      type: BudgetLedgerTransactionType.Deposit,
      date: "2024-03-15",
      amount: 200,
      description: "Income",
    });
    expect(result.id).toBe("txn-1");
    expect(result.ledgerId).toBe("ledger-1");
  });

  it("reads the calendar day as stored", () => {
    const result = firebaseToBudgetLedgerTransaction("txn-1", "ledger-1", {
      type: BudgetLedgerTransactionType.Deposit,
      date: "2024-06-01",
      amount: 100,
      description: "Test",
    });
    expect(result.date).toBe("2024-06-01");
  });

  it("rejects a stored ISO timestamp", () => {
    expect(() =>
      firebaseToBudgetLedgerTransaction("txn-1", "ledger-1", {
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-06-01T00:00:00.000Z",
        amount: 100,
        description: "Test",
      }),
    ).toThrow();
  });

  it("rejects a day that does not exist", () => {
    expect(() =>
      firebaseToBudgetLedgerTransaction("txn-1", "ledger-1", {
        type: BudgetLedgerTransactionType.Deposit,
        date: "2024-02-30",
        amount: 100,
        description: "Test",
      }),
    ).toThrow();
  });

  it("preserves enum value", () => {
    const result = firebaseToBudgetLedgerTransaction("txn-1", "ledger-1", {
      type: BudgetLedgerTransactionType.Expense,
      date: "2024-06-01",
      amount: 75,
      description: "Groceries",
    });
    expect(result.type).toBe(BudgetLedgerTransactionType.Expense);
  });
});
