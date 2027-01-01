import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  DAY,
  makeBudget,
  roof,
  savedEarlier,
} from "@/lib/goal-ledger-funding-tests/opening-fixtures";

const CLOSED = "2026-03-11";

/** A budget beside the closing one, collecting $50 a month from that day. */
const rent = (overrides = {}) => {
  const budget = makeGoal({
    createdAt: DAY,
    id: "rent",
    monthlyAmount: 50,
    priority: 3,
    refills: true,
    ...overrides,
  });
  delete budget.targetAmount;
  return budget;
};

describe("computeLedgerGoalFunding — closing shares like a deposit (#1376)", () => {
  it("shares a budget's unspent opening with the goals", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED })],
      [savedEarlier(100)],
    );
    expect({ roof: funded["roof"], unassigned }).toEqual({
      roof: 60,
      unassigned: 40,
    });
  });

  it("shares it the same way when the budget is deleted", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED, deletedAt: CLOSED })],
      [savedEarlier(100)],
    );
    expect(funded["roof"]).toBe(60);
  });

  it("shares only what is unspent", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED })],
      [savedEarlier(100), makeExpense(DAY, 20, { goalId: "fuel" })],
    );
    expect(funded["roof"]).toBe(40);
  });

  it("leaves it unassigned when nothing can take it", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [makeBudget(60, { closedAt: CLOSED })],
      [savedEarlier(100)],
    );
    expect(unassigned).toBe(100);
  });

  it("fills a waiting budget before the goals", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED }), rent()],
      [savedEarlier(100)],
    );
    // $50 for March and $10 of April's.
    expect(funded).toMatchObject({ rent: 60, roof: 0 });
  });

  it("fills a Bill that is due before the budgets", () => {
    const phone = makeGoal({
      bill: { nextDueOn: "2026-03-20" },
      cadence: { anchorOn: "2026-03-20", every: 1, unit: "month" },
      createdAt: DAY,
      id: "phone",
      periodAmount: 40,
      priority: 4,
      refills: true,
    });
    delete phone.targetAmount;
    const { funded } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED }), rent(), phone],
      [savedEarlier(100)],
    );
    expect(funded).toMatchObject({ phone: 40, rent: 20, roof: 0 });
  });

  it("refills a Ledger below zero first", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED })],
      [savedEarlier(100), makeExpense(CLOSED, 80)],
    );
    // $40 was free: the $80 leaves it $40 below zero.
    expect({ roof: funded["roof"], unassigned }).toEqual({
      roof: 20,
      unassigned: 0,
    });
  });

  it("shares what a goal closed by its purchase has left", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeGoal({ closedAt: CLOSED, id: "bike", targetAmount: 100 }), rent()],
      [makeDeposit("2026-03-01", 100), makeGoalPurchase("bike", CLOSED, 70)],
    );
    expect(funded).toMatchObject({ bike: 70, rent: 30 });
  });

  it("shares what a deleted Bill holds with a budget, then a goal", () => {
    const phone = makeGoal({
      bill: { nextDueOn: "2026-03-20" },
      cadence: { anchorOn: "2026-03-20", every: 1, unit: "month" },
      closedAt: CLOSED,
      createdAt: "2026-03-01",
      deletedAt: CLOSED,
      id: "phone",
      openingAmount: 120,
      periodAmount: 120,
      refills: true,
    });
    delete phone.targetAmount;
    const { funded } = computeLedgerGoalFunding(
      [roof(), phone, rent()],
      [makeDeposit("2026-03-01", 120)],
      undefined,
      "2026-03",
    );
    // Rent fills March and April at $50 each.
    expect(funded).toMatchObject({ phone: 0, rent: 100, roof: 20 });
  });

  it("gives a budget created that day none of it", () => {
    const { funded } = computeLedgerGoalFunding(
      [
        roof(),
        makeBudget(100, { closedAt: CLOSED }),
        rent({ createdAt: CLOSED, createdAtTime: `${CLOSED}T18:00:00.000Z` }),
      ],
      [savedEarlier(100)],
    );
    expect(funded).toMatchObject({ rent: 0, roof: 100 });
  });

  it("gives as much as a deposit of that amount that day would", () => {
    const others = [roof(), rent()];
    const deposited = computeLedgerGoalFunding(others, [
      savedEarlier(40),
      makeDeposit(CLOSED, 60),
    ]);
    const closed = computeLedgerGoalFunding(
      [...others, makeBudget(60, { closedAt: CLOSED })],
      [savedEarlier(100)],
    );
    expect(closed.funded).toMatchObject(deposited.funded);
  });

  it("never counts as income towards a goal's date", () => {
    const { budgetInflows, inflows } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { closedAt: CLOSED }), rent()],
      [savedEarlier(100)],
    );
    // Only the deposit the budget opened from is there, on its own day.
    expect(
      [...budgetInflows, ...inflows].map(({ date }) => date),
    ).not.toContain(CLOSED);
  });
});

describe("computeLedgerGoalFunding — several records giving back on one day (#1376)", () => {
  const capped = (id: string, priority: number) =>
    makeGoal({
      createdAt: "2026-02-02",
      id,
      monthlyAmount: 100,
      openingAmount: 100,
      priority,
      refills: true,
      targetAmount: 0,
    });
  const first = capped("first", 1);
  const second = capped("second", 2);

  it.each([
    ["in order", [first, second]],
    ["in reverse", [second, first]],
  ])("shares by priority with the records listed %s", (_, budgets) => {
    const tires = makeGoal({
      bill: { nextDueOn: "2026-03-20" },
      cadence: { anchorOn: "2026-03-20", every: 1, unit: "month" },
      createdAt: "2026-02-10",
      id: "tires",
      periodAmount: 50,
      priority: 3,
      refills: true,
    });
    delete tires.targetAmount;
    const { funded } = computeLedgerGoalFunding(
      [...budgets, tires],
      [makeDeposit("2026-02-01", 200)],
      undefined,
      "2026-03",
      "2026-03-01",
    );
    expect(funded).toEqual({ first: 100, second: 50, tires: 50 });
  });
});

describe("computeLedgerGoalFunding — an opening beside given-back money (#1376)", () => {
  it("stays the same when a goal moves away later that day", () => {
    const at = (time: string) => new Date(`${CLOSED}T${time}:00Z`);
    const lowered = makeGoal({
      createdAt: DAY,
      id: "lowered",
      openingAmount: 100,
      priorSettings: { [CLOSED]: { priority: 0, targetAmount: 100 } },
      priority: 0,
      targetAmount: 35,
    });
    const trip = makeGoal({ createdAt: DAY, id: "trip", targetAmount: 100 });
    const next = rent({
      createdAt: CLOSED,
      createdAtTime: at("09:00").toISOString(),
      monthlyAmount: 150,
      openingAmount: 150,
    });
    const before = computeLedgerGoalFunding(
      [lowered, trip, next],
      [savedEarlier(200)],
    );
    const after = computeLedgerGoalFunding(
      [
        lowered,
        {
          ...trip,
          closedAt: CLOSED,
          deletedAt: CLOSED,
          id: "left",
          movedGoalId: "trip",
        },
        next,
      ],
      [
        savedEarlier(200),
        makeExpense(CLOSED, before.funded["trip"] ?? 0, {
          createdAt: at("18:00"),
          goalId: "left",
          transferId: "left",
        }),
      ],
    );
    expect(before.funded["trip"]).toBeGreaterThan(0);
    expect(after.opened["rent"]).toBe(before.opened["rent"]);
  });
});
