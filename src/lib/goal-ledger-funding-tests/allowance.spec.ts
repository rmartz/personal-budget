import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const movies = makeGoal({
  id: "movies",
  priority: 2,
  targetAmount: 100,
  monthlyAmount: 60,
  refills: true,
});
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 10_000 });

describe("computeLedgerGoalFunding — budget allowances (#759)", () => {
  it("collects its monthly amount ahead of the goals", () => {
    // The budget ranks below the roof, yet takes its $60 first.
    const { funded } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 100)],
    );
    expect(funded).toEqual({ movies: 60, roof: 40 });
  });

  it("collects nothing more once it has its monthly amount", () => {
    const { funded } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 100), makeDeposit("2026-01-20", 100)],
    );
    expect(funded).toEqual({ movies: 60, roof: 140 });
  });

  it("collects again from the next month's deposits", () => {
    // $60 in January, then the $40 left below its $100 cap in February.
    const { collected, funded } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 100), makeDeposit("2026-02-05", 100)],
    );
    expect({ collected, funded }).toEqual({
      collected: { movies: { amount: 40, month: "2026-02" } },
      funded: { movies: 100, roof: 100 },
    });
  });

  it("repays an overspend through its collection", () => {
    // $60 collected, $80 spent: February's $60 repays the $20 and leaves $40.
    const { funded, owed } = computeLedgerGoalFunding(
      [movies, roof],
      [
        makeDeposit("2026-01-05", 60),
        makeGoalPurchase("movies", "2026-01-20", 80),
        makeDeposit("2026-02-05", 100),
      ],
    );
    expect({ funded, owed }).toEqual({
      funded: { movies: 120, roof: 40 },
      owed: {},
    });
  });

  it("holds nothing back for its own overspending", () => {
    // It owes $20; a $10 deposit is all collected, none held.
    const { owed, unassigned } = computeLedgerGoalFunding(
      [movies, roof],
      [
        makeDeposit("2026-01-05", 60),
        makeGoalPurchase("movies", "2026-01-20", 80),
        makeDeposit("2026-02-05", 10),
      ],
    );
    expect({ owed, unassigned }).toEqual({
      owed: { movies: 10 },
      unassigned: 0,
    });
  });

  it("collects only after the goals' overspending is held for", () => {
    // The roof owes $100, so the whole $100 deposit is held.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [movies, roof],
      [
        makeGoalPurchase("roof", "2026-01-02", 100),
        makeDeposit("2026-01-05", 100),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { movies: 0, roof: 0 },
      unassigned: 100,
    });
  });

  it("leaves what it collects out of the goals' deposit rate", () => {
    const { inflows } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 100)],
    );
    expect(inflows).toEqual([{ amount: 40, date: "2026-01-05" }]);
  });

  it("collects up to its cap when it has no monthly amount", () => {
    const { funded } = computeLedgerGoalFunding(
      [{ ...movies, monthlyAmount: undefined }, roof],
      [makeDeposit("2026-01-05", 150)],
    );
    expect(funded).toEqual({ movies: 100, roof: 50 });
  });
});
