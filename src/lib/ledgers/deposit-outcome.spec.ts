import { describe, expect, it } from "vitest";

import type { CalendarDay } from "@/lib/calendar-day";
import {
  BudgetLedgerTransactionType,
  isPlainDeposit,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  depositChangeBelowZero,
  type DepositLedger,
} from "@/lib/ledgers/deposit-outcome";
import { makeSpendTransaction } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const deposit = (amount: number, date: CalendarDay) =>
  makeSpendTransaction(BudgetLedgerTransactionType.Deposit, amount, date);
const expense = (amount: number, date: CalendarDay) =>
  makeSpendTransaction(BudgetLedgerTransactionType.Expense, amount, date);

const setAside = { ...deposit(300, "2026-12-01"), id: "set-aside" };

// $300 in and $220 spent: $80 of cash today, the 28th.
const ledger: DepositLedger = {
  ledger: {},
  postedThrough: "2026-12-28",
  posted: [setAside, expense(220, "2026-12-10")],
  scheduled: [],
};

describe("depositChangeBelowZero", () => {
  it("says how far below zero a lowered deposit takes cash", () => {
    expect(
      depositChangeBelowZero({
        change: { amount: 100, date: "2026-12-01" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(120);
  });

  it("says nothing while cash stays at zero or above", () => {
    expect(
      depositChangeBelowZero({
        change: { amount: 220, date: "2026-12-01" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(0);
  });

  it("says nothing of a deposit left as it was", () => {
    const short = {
      ...ledger,
      posted: [...ledger.posted, expense(100, "2026-12-11")],
    };
    expect(
      depositChangeBelowZero({
        change: { amount: 300, date: "2026-12-01" },
        depositId: "set-aside",
        ledger: short,
      }),
    ).toBe(0);
  });

  it("says how far below zero deleting the deposit takes cash", () => {
    expect(depositChangeBelowZero({ depositId: "set-aside", ledger })).toBe(
      220,
    );
  });

  it.each([
    ["counts a Bill's payment due next month", "2027-01-31", 130],
    ["leaves out a Bill's payment due after next month", "2027-02-01", 0],
  ])("%s", (_name, date, below) => {
    const rent = { ...expense(150, date), billDueOn: date };
    const covered = { ...setAside, amount: 400 };
    expect(
      depositChangeBelowZero({
        change: { amount: 260, date: "2026-12-01" },
        depositId: "set-aside",
        ledger: {
          ...ledger,
          posted: [covered, expense(240, "2026-12-10")],
          scheduled: [rent],
        },
      }),
    ).toBe(below);
  });

  it("counts a deposit moved past today as gone until its date", () => {
    expect(
      depositChangeBelowZero({
        change: { amount: 300, date: "2027-01-05" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(220);
  });

  // The owner's call on #1294: a change to history is the user's own, so
  // only today's cash and later count.
  it("says nothing of a back-dated move that leaves today's cash above zero", () => {
    expect(
      depositChangeBelowZero({
        change: { amount: 300, date: "2026-12-15" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(0);
  });

  it("warns of a back-dated change that leaves today's cash below zero", () => {
    expect(
      depositChangeBelowZero({
        change: { amount: 100, date: "2026-12-15" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(120);
  });

  it("counts a scheduled spend the lowered deposit no longer covers", () => {
    const later = {
      ...ledger,
      posted: [setAside],
      scheduled: [expense(220, "2027-01-10")],
    };
    expect(
      depositChangeBelowZero({
        change: { amount: 100, date: "2026-12-01" },
        depositId: "set-aside",
        ledger: later,
      }),
    ).toBe(120);
  });

  it("warns of a day the edit takes below zero despite a deeper low later", () => {
    // Already $920 short on Feb 1, until the Feb 10 deposit.
    const trough = {
      ...ledger,
      scheduled: [expense(1000, "2027-02-01"), deposit(1000, "2027-02-10")],
    };
    expect(
      depositChangeBelowZero({
        change: { amount: 300, date: "2027-01-05" },
        depositId: "set-aside",
        ledger: trough,
      }),
    ).toBe(220);
  });

  it("says nothing when the edit leaves every day as low as it was", () => {
    const trough = {
      ...ledger,
      scheduled: [expense(1000, "2027-02-01"), deposit(1000, "2027-02-10")],
    };
    expect(
      depositChangeBelowZero({
        change: { amount: 300, date: "2026-11-20" },
        depositId: "set-aside",
        ledger: trough,
      }),
    ).toBe(0);
  });

  it("says nothing once a later deposit covers the shortfall by today", () => {
    const covered = {
      ...ledger,
      posted: [...ledger.posted, deposit(200, "2026-12-20")],
    };
    expect(
      depositChangeBelowZero({
        change: { amount: 100, date: "2026-12-01" },
        depositId: "set-aside",
        ledger: covered,
      }),
    ).toBe(0);
  });

  it("counts what a cash cap sent to Investments before cash goes short", () => {
    // A $100 cap: $300 in leaves $100 cash and $200 invested, and the $150
    // spend takes all the cash and $50 of Investments.
    const capped = {
      ...ledger,
      ledger: { cashCap: 100 },
      posted: [setAside, expense(150, "2026-12-10")],
    };
    expect(
      depositChangeBelowZero({
        change: { amount: 100, date: "2026-12-01" },
        depositId: "set-aside",
        ledger: capped,
      }),
    ).toBe(50);
  });

  it("says nothing for a blank amount or a cleared date", () => {
    expect(
      depositChangeBelowZero({
        change: { amount: Number.NaN, date: "2026-12-01" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(0);
    expect(
      depositChangeBelowZero({
        change: { amount: 100, date: "" },
        depositId: "set-aside",
        ledger,
      }),
    ).toBe(0);
  });
});

describe("isPlainDeposit", () => {
  it("is true for a deposit of the ledger's own", () => {
    expect(isPlainDeposit(setAside)).toBe(true);
  });

  it("is false for one side of a transfer", () => {
    expect(isPlainDeposit({ ...setAside, transferId: "t" })).toBe(false);
  });

  it("is false for an expense", () => {
    expect(isPlainDeposit(expense(10, "2026-12-01"))).toBe(false);
  });
});
