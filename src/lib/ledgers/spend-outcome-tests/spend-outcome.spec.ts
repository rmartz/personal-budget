import { describe, expect, it } from "vitest";

import type { CalendarDay } from "@/lib/calendar-day";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { spendNeedsNote, spendOutcome } from "@/lib/ledgers/spend-outcome";
import { makeSpendTransaction } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const deposit = (amount: number, date: CalendarDay) =>
  makeSpendTransaction(BudgetLedgerTransactionType.Deposit, amount, date);
const expense = (amount: number, date: CalendarDay) =>
  makeSpendTransaction(BudgetLedgerTransactionType.Expense, amount, date);

// A $100 cash cap: a $150 deposit leaves $100 cash and $50 invested.
const capped = {
  ledger: { cashCap: 100 },
  transactions: [deposit(150, "2026-12-01")],
};

describe("spendOutcome", () => {
  it("draws nothing extra when cash covers the spend", () => {
    expect(
      spendOutcome({ amount: 30, date: "2026-12-10", ledger: capped }),
    ).toEqual({ belowZero: 0, budgetOver: 0, fromInvested: 0 });
  });

  it("takes what cash can't cover from the invested share", () => {
    expect(
      spendOutcome({ amount: 120, date: "2026-12-10", ledger: capped })
        .fromInvested,
    ).toBe(20);
  });

  it("leaves cash at zero while the invested share covers the rest", () => {
    expect(
      spendOutcome({ amount: 120, date: "2026-12-10", ledger: capped })
        .belowZero,
    ).toBe(0);
  });

  it("says how far below zero cash ends once both run out", () => {
    expect(
      spendOutcome({ amount: 190, date: "2026-12-10", ledger: capped })
        .belowZero,
    ).toBe(40);
  });

  it("counts a same-day deposit's overflow into the invested share", () => {
    const ledger = {
      ledger: { cashCap: 100 },
      transactions: [deposit(100, "2026-12-01"), deposit(50, "2026-12-10")],
    };
    expect(
      spendOutcome({ amount: 30, date: "2026-12-10", ledger }).fromInvested,
    ).toBe(30);
  });

  it("counts deposits after a back-dated spend", () => {
    const ledger = {
      ledger: { cashCap: 100 },
      transactions: [deposit(100, "2026-12-01"), deposit(50, "2026-12-20")],
    };
    expect(
      spendOutcome({ amount: 30, date: "2026-12-10", ledger }).fromInvested,
    ).toBe(30);
  });

  it("counts cash that is already below zero", () => {
    const ledger = {
      ledger: {},
      transactions: [deposit(10, "2026-12-01"), expense(35, "2026-12-02")],
    };
    expect(
      spendOutcome({ amount: 15, date: "2026-12-10", ledger }).belowZero,
    ).toBe(40);
  });

  it("says nothing of the Ledger while it isn't read", () => {
    expect(spendOutcome({ amount: 500, date: "2026-12-10" })).toEqual({
      belowZero: 0,
      budgetOver: 0,
      fromInvested: 0,
    });
  });

  it("says how far over its Budget the spend goes", () => {
    expect(
      spendOutcome({ amount: 550, budgetAvailable: 400, date: "2026-12-10" })
        .budgetOver,
    ).toBe(150);
  });

  it("adds a Budget's existing overspend", () => {
    expect(
      spendOutcome({ amount: 10, budgetAvailable: -150, date: "2026-12-10" })
        .budgetOver,
    ).toBe(160);
  });

  it("spends nothing for a blank amount", () => {
    expect(
      spendOutcome({
        amount: NaN,
        budgetAvailable: -5,
        date: "2026-12-10",
        ledger: capped,
      }),
    ).toEqual({ belowZero: 0, budgetOver: 0, fromInvested: 0 });
  });
});

describe("spendNeedsNote", () => {
  it("needs a note when the spend draws on the invested share", () => {
    expect(
      spendNeedsNote({ belowZero: 0, budgetOver: 0, fromInvested: 1 }),
    ).toBe(true);
  });

  it("needs none when the spend stays within cash and its Budget", () => {
    expect(
      spendNeedsNote({ belowZero: 0, budgetOver: 0, fromInvested: 0 }),
    ).toBe(false);
  });
});
