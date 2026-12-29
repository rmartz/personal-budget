import { describe, expect, it } from "vitest";

import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { type SpendLedger, spendOutcome } from "@/lib/ledgers/spend-outcome";
import { makeSpendTransaction } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const deposit = (amount: number, date: CalendarDay) =>
  makeSpendTransaction(BudgetLedgerTransactionType.Deposit, amount, date);
const expense = (amount: number, date: CalendarDay) =>
  makeSpendTransaction(BudgetLedgerTransactionType.Expense, amount, date);

const TODAY = "2026-12-28";

/** $300 of cash today, the 28th, with `scheduled` to come. */
function ledgerWith(
  scheduled: BudgetLedgerTransaction[],
  edited?: SpendLedger["edited"],
): SpendLedger {
  return {
    edited,
    ledger: {},
    posted: [deposit(300, "2026-12-01")],
    postedThrough: TODAY,
    scheduled,
  };
}

function belowZero(amount: number, date: CalendarDay, ledger: SpendLedger) {
  return spendOutcome({ amount, date, ledger }).belowZero;
}

describe("spendOutcome on later days (#1298)", () => {
  it("warns of a later scheduled spend it leaves short", () => {
    const ledger = ledgerWith([expense(250, "2027-01-10")]);
    expect(belowZero(100, TODAY, ledger)).toBe(50);
  });

  it("gives the deepest day it takes below zero", () => {
    const ledger = ledgerWith([
      expense(250, "2027-01-10"),
      expense(80, "2027-01-20"),
      deposit(500, "2027-01-25"),
    ]);
    expect(belowZero(100, TODAY, ledger)).toBe(130);
  });

  it("says nothing when the later spend is still covered", () => {
    const ledger = ledgerWith([expense(200, "2027-01-10")]);
    expect(belowZero(100, TODAY, ledger)).toBe(0);
  });

  it("says nothing of a shortfall before its own day", () => {
    const ledger = ledgerWith([
      expense(400, "2027-01-10"),
      deposit(500, "2027-01-15"),
    ]);
    expect(belowZero(100, "2027-01-20", ledger)).toBe(0);
  });
});

describe("spendOutcome for an edited expense (#1298)", () => {
  // A $150 expense on Jan 5 already leaves the $250 one short by $100.
  const edited = { expense: expense(150, "2027-01-05") };
  const ledger = ledgerWith([expense(250, "2027-01-10")], edited);

  it("warns when a larger amount takes a later day lower", () => {
    expect(belowZero(160, "2027-01-05", ledger)).toBe(110);
  });

  it("says nothing when a smaller amount leaves a day less short", () => {
    expect(belowZero(140, "2027-01-05", ledger)).toBe(0);
  });

  it("says nothing when it moves with every day as low as it was", () => {
    expect(belowZero(150, "2027-01-08", ledger)).toBe(0);
  });
});

describe("spendOutcome for an edited Bill payment (#1298)", () => {
  const phone = makeGoal({
    bill: { nextDueOn: "2027-03-01" },
    cadence: { anchorOn: "2027-01-01", every: 1, unit: "month" },
    id: "phone",
    periodAmount: 100,
  });
  const payment = (
    date: CalendarDay,
    isEstimate = true,
  ): BudgetLedgerTransaction => ({
    ...expense(100, date),
    billDueOn: date,
    ...(isEstimate ? { estimated: true as const } : {}),
    goalId: "phone",
  });
  const edited = { budget: phone, expense: payment("2027-01-01") };

  it("counts the later payments that follow its amount", () => {
    // $300 pays both at $160 but for $20.
    const ledger = ledgerWith([payment("2027-02-01")], edited);
    expect(belowZero(160, "2027-01-01", ledger)).toBe(20);
  });

  it("leaves a later payment that holds its actual at its amount", () => {
    const later = payment("2027-02-01", false);
    expect(belowZero(160, "2027-01-01", ledgerWith([later], edited))).toBe(0);
  });

  it("says nothing when a smaller amount lowers them all", () => {
    const ledger = ledgerWith(
      [payment("2027-02-01"), expense(200, "2027-02-10")],
      edited,
    );
    expect(belowZero(90, "2027-01-01", ledger)).toBe(0);
  });
});
