import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const roof = makeGoal({ id: "roof", priority: 1 });
const italy = makeGoal({ id: "italy", priority: 2, targetAmount: 500 });

describe("computeLedgerGoalFunding — earmarked deposits", () => {
  it("funds the earmarked goal alone", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-01-05", 300)],
    );
    expect(funded).toEqual({ roof: 0, italy: 300 });
  });

  it("splits the day's other deposits as usual", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-01-05", 100), makeDeposit("2026-01-05", 300)],
    );
    expect(funded).toEqual({ roof: 200, italy: 200 });
  });

  it("shares what the goal can't take among the other goals", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-01-05", 800)],
    );
    expect(funded).toEqual({ roof: 300, italy: 500 });
  });

  it("nets what the goal can't take against the day's expenses", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-01-05", 800), makeExpense("2026-01-05", 300)],
    );
    expect({ roof: funded["roof"], unassigned }).toEqual({
      roof: 0,
      unassigned: 0,
    });
  });

  it("funds the goal in full while spending has eaten into goal money", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof, italy],
      [makeExpense("2026-01-04", 300), makeEarmark("italy", "2026-01-05", 500)],
    );
    expect({ italy: funded["italy"], unassigned }).toEqual({
      italy: 500,
      unassigned: -300,
    });
  });

  it("stops at the target across two earmarks on one day", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeEarmark("italy", "2026-01-05", 400),
        makeEarmark("italy", "2026-01-05", 300),
      ],
    );
    expect(funded).toEqual({ roof: 200, italy: 500 });
  });

  it("adds to the funding a goal arrived with that day", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, { ...italy, createdAt: "2026-01-05", arrivalTransferId: "-m1" }],
      [
        makeDeposit("2026-01-05", 100, { goalId: "italy", transferId: "-m1" }),
        makeEarmark("italy", "2026-01-05", 300),
      ],
    );
    expect(funded).toEqual({ roof: 0, italy: 400 });
  });

  it("funds a same-day purchase of the goal", () => {
    const { owed } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeGoalPurchase("italy", "2026-01-05", 300),
        makeEarmark("italy", "2026-01-05", 300),
      ],
    );
    expect(owed).toEqual({});
  });

  it("funds a goal created after the deposit", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, { ...italy, createdAt: "2026-01-11" }],
      [makeEarmark("italy", "2026-01-05", 300)],
    );
    expect(funded).toEqual({ roof: 0, italy: 300 });
  });

  it("shares a deposit for a goal not in the ledger as usual", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof],
      [makeEarmark("gone", "2026-01-05", 300)],
    );
    expect(funded["roof"]).toBe(300);
  });
});

describe("computeLedgerGoalFunding — earmarks and closed goals", () => {
  const closedItaly = { ...italy, closedAt: "2026-02-01" };

  it("releases unspent earmarked funding when the goal closes", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, closedItaly],
      [makeEarmark("italy", "2026-01-05", 300)],
    );
    expect(funded).toEqual({ roof: 300, italy: 0 });
  });

  it("shares an earmark dated after the goal closed", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, closedItaly],
      [makeEarmark("italy", "2026-02-05", 300)],
    );
    expect(funded).toEqual({ roof: 300, italy: 0 });
  });

  it("gives a closed goal only what it was spent ahead by", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, closedItaly],
      [
        makeGoalPurchase("italy", "2026-02-01", 100),
        makeEarmark("italy", "2026-02-05", 300),
      ],
    );
    expect(funded).toEqual({ roof: 200, italy: 100 });
  });

  it("shares an earmark from between a goal's closing and its move here", () => {
    // Closed on 02-01 in another ledger, then moved here on 03-01.
    const { funded } = computeLedgerGoalFunding(
      [roof, { ...closedItaly, createdAt: "2026-03-01" }],
      [makeEarmark("italy", "2026-02-05", 300)],
    );
    expect(funded).toEqual({ roof: 300, italy: 0 });
  });

  it("releases an earmark from before the goal was created when it closes", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, { ...closedItaly, createdAt: "2026-01-11" }],
      [makeEarmark("italy", "2026-01-05", 300)],
    );
    expect(funded).toEqual({ roof: 300, italy: 0 });
  });

  it("gives nothing to a goal deleted that day while spent ahead", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, { ...closedItaly, deletedAt: "2026-02-01" }],
      [
        makeGoalPurchase("italy", "2026-01-05", 100),
        makeEarmark("italy", "2026-02-01", 300),
      ],
    );
    // Deleting it settles the 100 from unassigned money, not from the earmark.
    expect(funded["roof"]).toBe(300);
  });

  it("shares an earmark dated while a reopened goal was closed", () => {
    const { funded } = computeLedgerGoalFunding(
      [
        roof,
        {
          ...italy,
          closedPeriods: [{ closedAt: "2026-02-01", reopenedAt: "2026-03-01" }],
        },
      ],
      [makeEarmark("italy", "2026-02-05", 300)],
    );
    expect(funded).toEqual({ roof: 300, italy: 0 });
  });

  it("gives a goal nothing once it is deleted", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, { ...closedItaly, deletedAt: "2026-02-01" }],
      [makeEarmark("italy", "2026-02-05", 300)],
    );
    expect(funded).toEqual({ roof: 300, italy: 0 });
  });
});

describe("computeLedgerGoalFunding — earmarks and the deposit rate", () => {
  it("offers nothing to the rate, even for what the goal can't take", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-01-05", 800)],
    );
    expect(inflows).toEqual([]);
  });

  it("counts only the day's other deposits", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-01-05", 800), makeDeposit("2026-01-05", 200)],
    );
    expect(inflows).toEqual([{ date: "2026-01-05", amount: 200 }]);
  });

  it("counts them as if the earmark had not refilled the ledger", () => {
    // Alone, 200 would have refilled 150 of overspending and offered 50.
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeExpense("2026-01-04", 150),
        makeEarmark("italy", "2026-01-05", 800),
        makeDeposit("2026-01-05", 200),
      ],
    );
    expect(inflows).toEqual([{ date: "2026-01-05", amount: 50 }]);
  });
});

describe("computeLedgerGoalFunding — earmarks for a goal that came back", () => {
  const left = {
    ...italy,
    id: "italy-old",
    movedGoalId: "italy",
    closedAt: "2026-02-01",
    deletedAt: "2026-02-01",
  };
  const back = {
    ...italy,
    createdAt: "2026-03-01",
    arrivalTransferId: "-move2",
  };

  it("leaves what other goals got while it was away", () => {
    const { owed } = computeLedgerGoalFunding(
      [roof, left, back],
      [
        makeEarmark("italy", "2026-02-10", 400, { id: "-move1" }),
        makeGoalPurchase("roof", "2026-02-20", 400),
      ],
    );
    expect(owed).toEqual({});
  });

  it("funds it with a deposit recorded since, dated before it left", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, left, back],
      [makeEarmark("italy", "2026-01-20", 300, { id: "-move3" })],
    );
    expect(funded).toEqual({ roof: 0, "italy-old": 0, italy: 300 });
  });
});
