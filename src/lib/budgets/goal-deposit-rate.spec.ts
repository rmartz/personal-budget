import { describe, expect, it } from "vitest";

import {
  budgetsMonthlyDraw,
  goalDepositRate,
} from "@/lib/budgets/goal-deposit-rate";

// Holds $40 of its $300 target: $100 collected, $60 spent.
const movies = {
  closedAt: undefined,
  fundedAmount: 100,
  id: "movies",
  monthlyAmount: 60,
  owedAmount: 0,
  targetAmount: 300,
};
const spent = { movies: 60 };

describe("budgetsMonthlyDraw", () => {
  it("takes each open budget's monthly amount", () => {
    expect(budgetsMonthlyDraw([movies], spent)).toBe(60);
  });

  it("adds up every budget's draw", () => {
    const games = { ...movies, id: "games", monthlyAmount: 25 };
    expect(budgetsMonthlyDraw([movies, games], { ...spent, games: 60 })).toBe(
      85,
    );
  });

  it("takes no more than a budget's room below its target", () => {
    // $280 held of $300 leaves room for $20 of the $60.
    const nearlyFull = { ...movies, fundedAmount: 340 };
    expect(budgetsMonthlyDraw([nearlyFull], spent)).toBe(20);
  });

  it("takes all the room of a budget with no monthly amount", () => {
    const unlimited = { ...movies, monthlyAmount: undefined };
    expect(budgetsMonthlyDraw([unlimited], spent)).toBe(260);
  });

  it("counts what an open budget owes as room too", () => {
    // $100 collected, $130 spent: it owes $30, so $330 below its target.
    const unlimited = { ...movies, monthlyAmount: undefined };
    expect(budgetsMonthlyDraw([unlimited], { movies: 130 })).toBe(330);
  });

  it("takes a closed budget's monthly amount until what it owes is repaid", () => {
    const closed = { ...movies, closedAt: "2026-03-01", owedAmount: 45 };
    expect(budgetsMonthlyDraw([closed], {})).toBe(45);
  });

  it("takes nothing for a closed budget that owes nothing", () => {
    const closed = { ...movies, closedAt: "2026-03-01" };
    expect(budgetsMonthlyDraw([closed], spent)).toBe(0);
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
  // A new budget, empty, that will take $200 a month.
  const fresh = { ...movies, fundedAmount: 0, monthlyAmount: 200 };

  it("counts a budget already in the deposits' history only once", () => {
    // $1,000 a month came in; the budget collected $200 of each and spent it.
    const spentAll = { ...fresh, fundedAmount: 800 };
    expect(
      goalDepositRate(
        monthly(800),
        monthly(200),
        [spentAll],
        { movies: 800 },
        referenceDate,
      ),
    ).toBe(800);
  });

  it("lowers the rate by what a new budget will take", () => {
    expect(goalDepositRate(monthly(1000), [], [fresh], {}, referenceDate)).toBe(
      800,
    );
  });

  it("keeps the deposits' rate when budgets will take less than before", () => {
    // It took $300 a month, and now it is full: it will take nothing.
    const full = { ...movies, fundedAmount: 300, monthlyAmount: 300 };
    expect(
      goalDepositRate(monthly(700), monthly(300), [full], {}, referenceDate),
    ).toBe(700);
  });

  it("still counts what a deleted budget collected", () => {
    // A deleted budget took $200 a month; the new one will take as much.
    expect(
      goalDepositRate(monthly(800), monthly(200), [fresh], {}, referenceDate),
    ).toBe(800);
  });

  it("leaves out collections dated after the reference date", () => {
    const ahead = [{ amount: 1000, date: "2026-05-20" }];
    expect(
      goalDepositRate(monthly(1000), ahead, [fresh], {}, referenceDate),
    ).toBe(800);
  });

  it("starts the window at a collection before the first goal inflow", () => {
    // January's $1,000 all went to the budget: four months, $4,000 in all.
    const january = [{ amount: 1000, date: "2026-01-05" }];
    expect(
      goalDepositRate(
        monthly(1000).slice(1),
        january,
        [fresh],
        {},
        referenceDate,
      ),
    ).toBe(800);
  });

  it("never goes below zero", () => {
    const greedy = { ...fresh, monthlyAmount: 2000, targetAmount: 5000 };
    expect(
      goalDepositRate(monthly(1000), [], [greedy], {}, referenceDate),
    ).toBe(0);
  });
});
