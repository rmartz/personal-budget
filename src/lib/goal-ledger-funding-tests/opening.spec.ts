import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const DAY = "2026-03-10";
const at = (time: string) => new Date(`${DAY}T${time}:00.000Z`);

/** A budget created on `DAY`, asking to open with `openingAmount`. */
function makeBudget(
  openingAmount: number,
  overrides: Parameters<typeof makeGoal>[0] = {},
) {
  return makeGoal({
    id: "fuel",
    priority: 2,
    targetAmount: 300,
    monthlyAmount: 60,
    refills: true,
    openingAmount,
    createdAt: DAY,
    ...overrides,
  });
}

// A roof goal from before the budget's day.
const roof = () =>
  makeGoal({
    id: "roof",
    priority: 1,
    targetAmount: 1000,
    createdAt: "2026-03-05",
  });

// What the ledger held before the budget, with no goal to take it.
const savedEarlier = (amount: number) => makeDeposit("2026-03-01", amount);

describe("computeLedgerGoalFunding — a record's opening amount (#1068)", () => {
  it("gives a new budget its opening amount from free money", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { fuel: 60 },
      unassigned: 440,
    });
  });

  it("reports what it opened with", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500)],
    );
    expect(opened).toEqual({ fuel: 60 });
  });

  it("gives only the free money there is when it is less", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(40)],
    );
    expect(funded).toEqual({ fuel: 40 });
  });

  it("gives nothing when the ledger has no free money", () => {
    // The roof took the whole deposit.
    const bigRoof = makeGoal({ id: "roof", priority: 1, targetAmount: 1000 });
    const { opened } = computeLedgerGoalFunding(
      [bigRoof, makeBudget(60)],
      [savedEarlier(200)],
    );
    expect(opened).toEqual({});
  });

  it("never takes on a negative ledger balance", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [makeExpense("2026-03-01", 25)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { fuel: 0 },
      unassigned: -25,
    });
  });

  it("never takes what other goals hold", () => {
    const smallRoof = makeGoal({ id: "roof", priority: 1, targetAmount: 150 });
    // The roof holds $150 of the $200; $50 is free.
    const { funded } = computeLedgerGoalFunding(
      [smallRoof, makeBudget(60)],
      [savedEarlier(200)],
    );
    expect(funded).toEqual({ roof: 150, fuel: 50 });
  });

  it("never takes what a goal owes", () => {
    // $200 came in before the roof; the roof then spent $50 it didn't have.
    const { funded } = computeLedgerGoalFunding(
      [roof(), makeBudget(200)],
      [savedEarlier(200), makeGoalPurchase("roof", "2026-03-05", 50)],
    );
    expect(funded["fuel"]).toBe(150);
  });

  it("never fills it past its cap", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeBudget(100, { targetAmount: 60 })],
      [savedEarlier(500)],
    );
    expect(funded).toEqual({ fuel: 60 });
  });

  it("doesn't count towards the month's collection", () => {
    // It still collects its $60 for April from a later March deposit.
    const { collected } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500), makeDeposit("2026-03-12", 100)],
    );
    expect(collected).toEqual({ fuel: [{ amount: 60, month: "2026-03" }] });
  });

  it("holds its opening and its collection together", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500), makeDeposit("2026-03-12", 100)],
    );
    expect(funded).toEqual({ fuel: 120 });
  });

  it("is never counted as a deposit for goal ETAs", () => {
    const { budgetInflows, inflows } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500)],
    );
    // Only the deposit counts, on its own day.
    expect({ budgetInflows, inflows }).toEqual({
      budgetInflows: [],
      inflows: [{ amount: 500, date: "2026-03-01" }],
    });
  });

  // A budget created at 10:00 between a $40 and a $100 deposit.
  const between = () =>
    computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("10:00").toISOString() })],
      [
        makeDeposit(DAY, 40, { createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );

  it("draws on deposits recorded before it that day, not after", () => {
    expect(between().opened).toEqual({ fuel: 40 });
  });

  it("collects its next month from a deposit recorded after it that day", () => {
    // $40 opening, then $60 collected for next month.
    expect(between().funded).toEqual({ fuel: 100 });
  });

  it("opens at the start of its day when it was saved with no time", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(10), makeDeposit(DAY, 100)],
    );
    expect(opened).toEqual({ fuel: 10 });
  });

  it("takes nothing for a record saved without an opening amount", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60, { openingAmount: undefined })],
      [savedEarlier(500)],
    );
    expect(opened).toEqual({});
  });

  it("keeps its opening when spending recorded after it that day eats into free money", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("09:00").toISOString() })],
      [savedEarlier(100), makeExpense(DAY, 80, { createdAt: at("10:00") })],
    );
    expect(opened).toEqual({ fuel: 60 });
  });

  it("takes spending recorded after it from unassigned money, below zero if need be", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("09:00").toISOString() })],
      [savedEarlier(100), makeExpense(DAY, 80, { createdAt: at("10:00") })],
    );
    expect(unassigned).toBe(-40);
  });

  it("never owes for spending its opening when later spending eats into free money", () => {
    const { owed } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("09:00").toISOString() })],
      [
        savedEarlier(100),
        makeExpense(DAY, 60, { createdAt: at("09:30"), goalId: "fuel" }),
        makeExpense(DAY, 80, { createdAt: at("10:00") }),
      ],
    );
    expect(owed).toEqual({});
  });

  it("never opens from a deposit recorded after it to cover spending before it", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("10:00").toISOString() })],
      [
        savedEarlier(100),
        makeExpense(DAY, 80, { createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );
    expect(opened).toEqual({ fuel: 20 });
  });

  it("never takes what a goal spent earlier that day beyond its funding", () => {
    // The roof spent $150 it didn't have before the budget was created.
    const { opened } = computeLedgerGoalFunding(
      [roof(), makeBudget(200, { createdAtTime: at("10:00").toISOString() })],
      [
        savedEarlier(200),
        makeExpense(DAY, 150, { createdAt: at("09:00"), goalId: "roof" }),
      ],
    );
    expect(opened).toEqual({ fuel: 50 });
  });

  it("leaves held money for the goals once an earmark repays what it covered", () => {
    // The roof overspent by $50, then a $30 deposit was held for it; a $50
    // earmark repays it on the day the budget is created.
    const { opened } = computeLedgerGoalFunding(
      [roof(), makeBudget(100)],
      [
        makeGoalPurchase("roof", "2026-03-05", 50),
        makeDeposit("2026-03-06", 30),
        makeDeposit(DAY, 50, { goalId: "roof" }),
      ],
    );
    expect(opened).toEqual({});
  });

  it("leaves how goals share its day alone when it opens with nothing", () => {
    // The roof took the 09:00 deposit, so the budget opens with nothing;
    // the day still nets to $20 for the roof.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { createdAtTime: at("10:00").toISOString() })],
      [
        makeDeposit(DAY, 100, { createdAt: at("09:00") }),
        makeExpense(DAY, 80, { createdAt: at("11:00") }),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { fuel: 0, roof: 20 },
      unassigned: 0,
    });
  });

  it("never grows from an earmark recorded after it", () => {
    // The roof spent $150 it didn't have; a later earmark repays it.
    const { opened } = computeLedgerGoalFunding(
      [roof(), makeBudget(200, { createdAtTime: at("10:00").toISOString() })],
      [
        savedEarlier(200),
        makeExpense(DAY, 150, { createdAt: at("09:00"), goalId: "roof" }),
        makeDeposit(DAY, 150, { createdAt: at("11:00"), goalId: "roof" }),
      ],
    );
    expect(opened).toEqual({ fuel: 50 });
  });

  describe("when the budget closes on a later day", () => {
    it("gives its unspent opening back to unassigned money when deleted", () => {
      const deleted = makeBudget(60, {
        closedAt: "2026-03-11",
        deletedAt: "2026-03-11",
      });
      const { unassigned } = computeLedgerGoalFunding(
        [roof(), deleted],
        [savedEarlier(100)],
      );
      expect(unassigned).toBe(100);
    });

    it("gives the goals none of its opening", () => {
      const { funded } = computeLedgerGoalFunding(
        [roof(), makeBudget(60, { closedAt: "2026-03-11" })],
        [savedEarlier(100)],
      );
      expect(funded["roof"]).toBe(0);
    });

    it("gives back only what it hasn't spent of its opening", () => {
      const { unassigned } = computeLedgerGoalFunding(
        [roof(), makeBudget(60, { closedAt: "2026-03-11" })],
        [savedEarlier(100), makeExpense(DAY, 20, { goalId: "fuel" })],
      );
      // $100 less the $20 it spent.
      expect(unassigned).toBe(80);
    });

    it("still gives the goals what it collected from deposits", () => {
      // It opens with $60, collects $60 of the 03-12 deposit for April
      // (the roof takes the other $40), then closes on 03-13.
      const { funded } = computeLedgerGoalFunding(
        [roof(), makeBudget(60, { closedAt: "2026-03-13" })],
        [savedEarlier(100), makeDeposit("2026-03-12", 100)],
      );
      expect(funded["roof"]).toBe(100);
    });

    it("gives its opening back only once when it closes again", () => {
      const reopened = makeBudget(60, {
        closedAt: "2026-03-14",
        closedPeriods: [{ closedAt: "2026-03-11", reopenedAt: "2026-03-12" }],
      });
      // Reopened, it collects $60 of the 03-13 deposit; closing again gives
      // that to the roof, and the opening isn't given back a second time.
      const { unassigned } = computeLedgerGoalFunding(
        [roof(), reopened],
        [savedEarlier(100), makeDeposit("2026-03-13", 100)],
      );
      expect(unassigned).toBe(100);
    });

    it("gives the goals what it collected after reopening, never more of its opening", () => {
      // Its cap came down to $20 on 03-11 ($40 to the roof), so closing on
      // 03-12 gave $20 back. Reopened with its cap back at $60, it collects
      // $60 of the 03-14 deposit, which its second closing gives the roof.
      const budget = makeBudget(60, {
        targetAmount: 60,
        priorSettings: {
          "2026-03-11": { priority: 2, targetAmount: 60, monthlyAmount: 60 },
          "2026-03-13": { priority: 2, targetAmount: 20, monthlyAmount: 60 },
        },
        closedAt: "2026-03-15",
        closedPeriods: [{ closedAt: "2026-03-12", reopenedAt: "2026-03-13" }],
      });
      const { unassigned } = computeLedgerGoalFunding(
        [roof(), budget],
        [savedEarlier(100), makeDeposit("2026-03-14", 100)],
      );
      expect(unassigned).toBe(60);
    });
  });
});
