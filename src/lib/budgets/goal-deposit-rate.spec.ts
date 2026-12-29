import { describe, expect, it } from "vitest";

import {
  budgetsMonthlyDraw,
  goalDepositRate,
} from "@/lib/budgets/goal-deposit-rate";

const movies = {
  closedAt: undefined,
  monthlyAmount: 60,
  owedAmount: 0,
  targetAmount: 300,
};

describe("budgetsMonthlyDraw", () => {
  it("takes each open budget's monthly amount", () => {
    expect(budgetsMonthlyDraw([movies], "2026-06")).toBe(60);
  });

  it("adds up every budget's draw", () => {
    const games = { ...movies, monthlyAmount: 25 };
    expect(budgetsMonthlyDraw([movies, games], "2026-06")).toBe(85);
  });

  it("takes its monthly amount from an open budget with no cap (#1082)", () => {
    const groceries = {
      ...movies,
      monthlyAmount: 400,
      targetAmount: undefined,
    };
    expect(budgetsMonthlyDraw([groceries], "2026-06")).toBe(400);
  });

  it("takes an open budget's whole monthly amount past its carryover cap (#1156)", () => {
    // Its $40 cap limits only what carries over: it collects all $60.
    const small = { ...movies, targetAmount: 40 };
    expect(budgetsMonthlyDraw([small], "2026-06")).toBe(60);
  });

  it("takes a Bill's fullest projected month, never an unlimited draw (#1291)", () => {
    // $60 every 2 weeks, with no cap and no monthly amount: on its steady
    // schedule it collects $130.45 a month.
    const phone = {
      ...movies,
      cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" } as const,
      monthlyAmount: undefined,
      periodAmount: 60,
      targetAmount: undefined,
    };
    expect(budgetsMonthlyDraw([phone], "2027-01")).toBe(130.45);
  });

  it("takes the whole target of a budget with no monthly amount", () => {
    const unlimited = { ...movies, monthlyAmount: undefined };
    expect(budgetsMonthlyDraw([unlimited], "2026-06")).toBe(300);
  });

  it("takes a closed budget's monthly amount until what it owes is repaid", () => {
    const closed = { ...movies, closedAt: "2026-03-01", owedAmount: 45 };
    expect(budgetsMonthlyDraw([closed], "2026-06")).toBe(45);
  });

  it("takes all a closed budget with no monthly amount owes", () => {
    const closed = {
      ...movies,
      closedAt: "2026-03-01",
      monthlyAmount: undefined,
      owedAmount: 145,
    };
    expect(budgetsMonthlyDraw([closed], "2026-06")).toBe(145);
  });

  it("takes nothing for a closed budget that owes nothing", () => {
    const closed = { ...movies, closedAt: "2026-03-01" };
    expect(budgetsMonthlyDraw([closed], "2026-06")).toBe(0);
  });
});

describe("goalDepositRate", () => {
  // Read on May 1, four months after the first deposit.
  const referenceDate = new Date(2026, 4, 1);
  const monthly = (amount: number) =>
    ["2026-01-05", "2026-02-05", "2026-03-05", "2026-04-05"].map((date) => ({
      amount,
      date,
    }));
  // A budget that will take $200 a month.
  const fresh = { ...movies, monthlyAmount: 200 };

  it("counts a budget already in the deposits' history only once", () => {
    // $1,000 a month came in, and the budget collected $200 of each.
    expect(
      goalDepositRate(monthly(800), monthly(200), [fresh], referenceDate),
    ).toBe(800);
  });

  it("lowers the rate by what a new budget will take", () => {
    expect(goalDepositRate(monthly(1000), [], [fresh], referenceDate)).toBe(
      800,
    );
  });

  it("keeps the deposits' rate when budgets will take less than before", () => {
    // It took $300 a month, and now takes $100.
    const lowered = { ...movies, monthlyAmount: 100 };
    expect(
      goalDepositRate(monthly(700), monthly(300), [lowered], referenceDate),
    ).toBe(700);
  });

  it("still counts what a deleted budget collected", () => {
    // A deleted budget took $200 a month; the new one will take as much.
    expect(
      goalDepositRate(monthly(800), monthly(200), [fresh], referenceDate),
    ).toBe(800);
  });

  it("leaves out collections dated after the reference date", () => {
    const ahead = [{ amount: 1000, date: "2026-05-20" }];
    expect(goalDepositRate(monthly(1000), ahead, [fresh], referenceDate)).toBe(
      800,
    );
  });

  it("starts the window at a collection before the first goal inflow", () => {
    // January's $1,000 all went to the budget: four months, $4,000 in all.
    const january = [{ amount: 1000, date: "2026-01-05" }];
    expect(
      goalDepositRate(monthly(1000).slice(1), january, [fresh], referenceDate),
    ).toBe(800);
  });

  it("never goes below zero", () => {
    const greedy = { ...fresh, monthlyAmount: 2000, targetAmount: 5000 };
    expect(goalDepositRate(monthly(1000), [], [greedy], referenceDate)).toBe(0);
  });
});
