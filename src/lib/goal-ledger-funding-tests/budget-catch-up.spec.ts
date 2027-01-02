import { describe, expect, it } from "vitest";

import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

// $300 a month, created on December 15 with nothing free to open with, by a
// user who deposits on the 1st (#1156's worked example).
const groceries = makeGoal({
  createdAt: "2026-12-15",
  id: "groceries",
  monthlyAmount: 300,
  priority: 2,
  refills: true,
  targetAmount: 1000,
});
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 10_000 });

describe("computeLedgerGoalFunding — a budget catching up a short month (#1156)", () => {
  it("collects for January and February on January 1, then for March on February 1", () => {
    const { collected } = computeLedgerGoalFunding(
      [groceries, roof],
      [makeDeposit("2027-01-01", 1000), makeDeposit("2027-02-01", 1000)],
    );
    expect(collected).toEqual({
      groceries: [
        { amount: 300, month: "2027-01" },
        { amount: 300, month: "2027-02" },
        { amount: 300, month: "2027-03" },
      ],
    });
  });

  it("makes the catch-up spendable at once", () => {
    // The two functions together: January's $300 is spendable in January,
    // February's is still collecting.
    const { collected, funded } = computeLedgerGoalFunding(
      [groceries, roof],
      [makeDeposit("2027-01-01", 1000)],
    );
    const figures = computeBudgetFigures(
      {
        collected: collected["groceries"],
        fundedAmount: funded["groceries"] ?? 0,
        monthlyAmount: 300,
        targetAmount: 1000,
      },
      0,
      "2027-01",
      0,
    );
    expect(figures).toMatchObject({
      availableAmount: 300,
      carriedOverLeftAmount: 0,
      collectingAmount: 300,
    });
  });

  it("fills the short month first when a deposit can't cover both", () => {
    // $400 on the 1st: all of January's $300, then $100 for February; the
    // 15th's deposit collects February's other $200.
    const { collected } = computeLedgerGoalFunding(
      [groceries, roof],
      [makeDeposit("2027-01-01", 400), makeDeposit("2027-01-15", 400)],
    );
    expect(collected).toEqual({
      groceries: [
        { amount: 300, month: "2027-01" },
        { amount: 300, month: "2027-02" },
      ],
    });
  });

  it("fills every budget's short month before any next month", () => {
    // $400 on January 1: groceries' January and gas's January ($100) come
    // before groceries' February, which gets what is left, $0.
    const gas = makeGoal({
      createdAt: "2026-12-15",
      id: "gas",
      monthlyAmount: 100,
      priority: 3,
      refills: true,
      targetAmount: 1000,
    });
    const { collected } = computeLedgerGoalFunding(
      [groceries, gas, roof],
      [makeDeposit("2027-01-01", 400)],
    );
    expect(collected).toEqual({
      gas: [{ amount: 100, month: "2027-01" }],
      groceries: [{ amount: 300, month: "2027-01" }],
    });
  });

  it("collects both months whatever its carryover cap", () => {
    // A $100 carryover cap limits only what carries over, never this
    // month's allowance or next month's.
    const { collected } = computeLedgerGoalFunding(
      [{ ...groceries, targetAmount: 100 }, roof],
      [makeDeposit("2027-01-01", 1000)],
    );
    expect(collected).toEqual({
      groceries: [
        { amount: 300, month: "2027-01" },
        { amount: 300, month: "2027-02" },
      ],
    });
  });

  it("carries over no more than its carryover cap", () => {
    // January's $300 goes unspent. On February 1 it carries over $100 of it,
    // beside February's $300, and the other $200 goes to the roof before
    // March's $300 is collected: $700 in all.
    const { funded } = computeLedgerGoalFunding(
      [{ ...groceries, targetAmount: 100 }, roof],
      [makeDeposit("2027-01-01", 1000), makeDeposit("2027-02-01", 1000)],
    );
    expect(funded["groceries"]).toBe(700);
  });

  it("never funds a past month", () => {
    // Created in December, first funded in March: only March and April.
    const { collected } = computeLedgerGoalFunding(
      [groceries, roof],
      [makeDeposit("2027-03-01", 1000)],
    );
    expect(collected).toEqual({
      groceries: [
        { amount: 300, month: "2027-03" },
        { amount: 300, month: "2027-04" },
      ],
    });
  });

  it("doesn't refill money it spent ahead", () => {
    // $450 spent in January, $150 of it February's: February isn't short of
    // anything it was given, so February 1 collects only for March.
    const { collected } = computeLedgerGoalFunding(
      [groceries, roof],
      [
        makeDeposit("2027-01-01", 1000),
        makeGoalPurchase("groceries", "2027-01-20", 450),
        makeDeposit("2027-02-01", 1000),
      ],
    );
    expect(collected["groceries"]?.at(-1)).toEqual({
      amount: 300,
      month: "2027-03",
    });
  });

  it("still shows money it spent ahead after a lowered cap", () => {
    // $600 collected on January 1, $450 spent on the 20th, then the cap comes
    // down from $1,000 to $100 on the 25th. It carries nothing over, so
    // nothing leaves, and its collections stay above what it holds: $150 of
    // February is spent ahead.
    const { collected } = computeLedgerGoalFunding(
      [
        {
          ...groceries,
          targetAmount: 100,
          priorSettings: {
            "2027-01-25": {
              monthlyAmount: 300,
              priority: 2,
              targetAmount: 1000,
            },
          },
        },
        roof,
      ],
      [
        makeDeposit("2027-01-01", 1000),
        makeGoalPurchase("groceries", "2027-01-20", 450),
      ],
      undefined,
      "2027-02",
    );
    expect(collected).toEqual({
      groceries: [
        { amount: 300, month: "2027-01" },
        { amount: 300, month: "2027-02" },
      ],
    });
  });

  it("counts its opening as its first month's allowance", () => {
    // It opened with $300 of the ledger's free money on December 15 and spent
    // none: that is December's allowance, which carries over. January's
    // allowance is apart from it, so January 1 collects January and February.
    const { collected } = computeLedgerGoalFunding(
      [
        { ...groceries, openingAmount: 300 },
        { ...roof, createdAt: "2026-12-20" },
      ],
      [makeDeposit("2026-12-01", 300), makeDeposit("2027-01-01", 1000)],
    );
    expect(collected).toEqual({
      groceries: [
        { amount: 300, month: "2026-12" },
        { amount: 300, month: "2027-01" },
        { amount: 300, month: "2027-02" },
      ],
    });
  });
});
