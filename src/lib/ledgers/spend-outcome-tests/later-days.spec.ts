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
function makeLedgerWith(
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
  it("warns of a later day it takes below zero", () => {
    const ledger = makeLedgerWith([expense(250, "2027-01-10")]);
    expect(belowZero(100, TODAY, ledger)).toBe(50);
  });

  it("gives the deepest day it takes below zero", () => {
    const ledger = makeLedgerWith([
      expense(250, "2027-01-10"),
      expense(40, "2027-01-20"),
      deposit(500, "2027-01-25"),
    ]);
    expect(belowZero(100, TODAY, ledger)).toBe(90);
  });

  it("says nothing when the later spend is still covered", () => {
    const ledger = makeLedgerWith([expense(200, "2027-01-10")]);
    expect(belowZero(100, TODAY, ledger)).toBe(0);
  });

  it("says nothing of a later day that is already short", () => {
    // $500 short from Jan 10 without it.
    const ledger = makeLedgerWith([expense(800, "2027-01-10")]);
    expect(belowZero(5, TODAY, ledger)).toBe(0);
  });

  it("leaves a day already short out of a newly short one's figure", () => {
    // $10 left on Jan 10, then $490 short on Jan 20.
    const ledger = makeLedgerWith([
      expense(290, "2027-01-10"),
      expense(500, "2027-01-20"),
    ]);
    expect(belowZero(15, TODAY, ledger)).toBe(5);
  });

  it("warns when its own day is already short", () => {
    const ledger = makeLedgerWith([expense(400, "2027-01-10")]);
    expect(belowZero(5, "2027-01-10", ledger)).toBe(105);
  });

  it("warns when today is already short, for a back-dated spend", () => {
    const short = {
      ...makeLedgerWith([]),
      posted: [deposit(300, "2026-12-01"), expense(400, "2026-12-20")],
    };
    expect(belowZero(5, "2026-12-10", short)).toBe(105);
  });
});

describe("spendOutcome on later days with Investments (#1298)", () => {
  // A $30 cap: $30 of cash and $50 invested.
  const makeCappedLedger = (later: number): SpendLedger => ({
    ...makeLedgerWith([expense(later, "2027-01-10")]),
    ledger: { cashCap: 30 },
    posted: [deposit(80, "2026-12-01")],
  });

  it("says nothing of a later spend that Investments still cover", () => {
    expect(belowZero(60, TODAY, makeCappedLedger(20))).toBe(0);
  });

  it("warns once a later spend uses up cash and Investments", () => {
    expect(belowZero(60, TODAY, makeCappedLedger(40))).toBe(20);
  });
});

describe("spendOutcome for an edited expense (#1298)", () => {
  // A $150 expense on Jan 5 leaves $150, and $30 once Jan 10's is spent.
  const edited = { expense: expense(150, "2027-01-05") };
  const ledger = makeLedgerWith([expense(120, "2027-01-10")], edited);

  it("warns when a larger amount takes a later day below zero", () => {
    expect(belowZero(200, "2027-01-05", ledger)).toBe(20);
  });

  it("warns when a posted expense's larger amount leaves a later day short", () => {
    const posted = makeLedgerWith([expense(120, "2027-01-10")], {
      expense: expense(150, "2026-12-10"),
    });
    expect(belowZero(200, "2026-12-10", posted)).toBe(20);
  });

  it("says nothing of a later day the saved expense already left short", () => {
    const short = makeLedgerWith([expense(250, "2027-01-10")], edited);
    expect(belowZero(160, "2027-01-05", short)).toBe(0);
  });

  it("says nothing at all when a smaller amount leaves its day less short", () => {
    // A $100 cap: $100 cash and $200 invested, all spent and $50 more.
    const short = {
      ...makeLedgerWith([], { expense: expense(350, "2027-01-05") }),
      ledger: { cashCap: 100 },
    };
    expect(
      spendOutcome({ amount: 340, date: "2027-01-05", ledger: short }),
    ).toEqual({ belowZero: 0, budgetOver: 0, fromInvested: 0 });
  });

  it("says nothing when it moves to a day already as low", () => {
    const short = makeLedgerWith([expense(250, "2027-01-10")], edited);
    expect(belowZero(150, "2027-01-12", short)).toBe(0);
  });
});

describe("spendOutcome for an edited Bill payment (#1298)", () => {
  const phone = makeGoal({
    bill: { nextDueOn: "2027-03-01" },
    cadence: { anchorOn: "2027-01-01", every: 1, unit: "month" },
    id: "phone",
    periodAmount: 100,
  });
  const makePayment = (
    date: CalendarDay,
    isEstimate = true,
  ): BudgetLedgerTransaction => ({
    ...expense(100, date),
    billDueOn: date,
    ...(isEstimate ? { estimated: true as const } : {}),
    goalId: "phone",
  });
  const edited = { budget: phone, expense: makePayment("2027-01-01") };

  it("counts the later payments that follow its amount", () => {
    // $300 pays both at $160 but for $20.
    const ledger = makeLedgerWith([makePayment("2027-02-01")], edited);
    expect(belowZero(160, "2027-01-01", ledger)).toBe(20);
  });

  it("leaves a later payment that holds its actual at its amount", () => {
    const later = makePayment("2027-02-01", false);
    expect(belowZero(160, "2027-01-01", makeLedgerWith([later], edited))).toBe(
      0,
    );
  });

  it("says nothing when a smaller amount lowers them all", () => {
    const ledger = makeLedgerWith(
      [makePayment("2027-02-01"), expense(200, "2027-02-10")],
      edited,
    );
    expect(belowZero(90, "2027-01-01", ledger)).toBe(0);
  });
});
