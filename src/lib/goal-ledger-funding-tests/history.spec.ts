import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const roof = makeGoal({ id: "roof", priority: 1 });
const italy = makeGoal({ id: "italy", priority: 2, targetAmount: 500 });

describe("computeLedgerGoalFunding — funding history", () => {
  it("records each goal's share of a day's deposits", () => {
    const { history } = computeLedgerGoalFunding(
      [roof, italy],
      [makeDeposit("2026-01-05", 300)],
    );
    expect(history).toEqual({
      roof: [{ date: "2026-01-05", amount: 200 }],
      italy: [{ date: "2026-01-05", amount: 100 }],
    });
  });

  it("records an earmarked deposit on its goal alone", () => {
    const { history } = computeLedgerGoalFunding(
      [roof, italy],
      [makeEarmark("italy", "2026-02-03", 120)],
    );
    expect(history).toEqual({
      italy: [{ date: "2026-02-03", amount: 120 }],
    });
  });

  it("lists a goal's days oldest first", () => {
    const { history } = computeLedgerGoalFunding(
      [italy],
      [makeDeposit("2026-03-01", 40), makeDeposit("2026-01-01", 60)],
    );
    expect(history["italy"]).toEqual([
      { date: "2026-01-01", amount: 60 },
      { date: "2026-03-01", amount: 40 },
    ]);
  });

  it("records funding a closing gives back as a loss", () => {
    const closing = makeGoal({
      id: "italy",
      priority: 2,
      targetAmount: 500,
      closedAt: "2026-02-10",
      purchases: [{ id: "p", amount: 150, date: "2026-02-10" }],
    });
    const { history } = computeLedgerGoalFunding(
      [roof, closing],
      [
        makeDeposit("2026-01-05", 600),
        makeGoalPurchase("italy", "2026-02-10", 150),
      ],
    );
    expect(history["italy"]).toEqual([
      { date: "2026-01-05", amount: 200 },
      { date: "2026-02-10", amount: -50 },
    ]);
  });

  it("leaves out a day that changes no goal's funding", () => {
    const { history } = computeLedgerGoalFunding(
      [italy],
      [makeGoalPurchase("italy", "2026-01-05", 10)],
    );
    expect(history).toEqual({});
  });
});
