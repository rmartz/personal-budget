import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

// $60 a month with no cap (#1082), ahead of the roof.
const groceries = makeGoal({
  id: "groceries",
  priority: 2,
  targetAmount: undefined,
  monthlyAmount: 60,
  refills: true,
});
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 10_000 });

const threeMonths = [
  makeDeposit("2026-01-05", 100),
  makeDeposit("2026-02-05", 100),
  makeDeposit("2026-03-05", 100),
];

describe("computeLedgerGoalFunding — a budget with no cap (#1082)", () => {
  it("collects its monthly amount every month, with no limit on what it holds", () => {
    // January's $100 is $60 for January and $40 for February (#1156).
    // January's unspent $60 carries over apart from February's allowance,
    // so February's deposit makes up its short $20 and collects March's
    // $60, and March's collects April's: $60 for each of four months.
    const { funded } = computeLedgerGoalFunding([groceries, roof], threeMonths);
    expect(funded).toEqual({ groceries: 240, roof: 60 });
  });

  it("keeps collecting from the day its cap is removed", () => {
    // Capped at $100 until March 1, which limits only what it carries over
    // (#1156), never more than $60 then: it collects as if uncapped.
    const once = makeGoal({
      ...groceries,
      priorSettings: {
        "2026-03-01": { monthlyAmount: 60, priority: 2, targetAmount: 100 },
      },
    });
    const { funded } = computeLedgerGoalFunding([once, roof], threeMonths);
    expect(funded["groceries"]).toBe(240);
  });

  it("gives what it holds past a cap added later to the goals", () => {
    // $180 collected with no cap by February; capped at $100 from February 28,
    // which limits only what it carries over (#1156), from March 1. It then
    // holds March's $60 and $120 carried over, so $20 goes to the goals, and on
    // March 5 it collects April's $60.
    const capped = makeGoal({
      ...groceries,
      targetAmount: 100,
      priorSettings: { "2026-02-28": { monthlyAmount: 60, priority: 2 } },
    });
    const { funded } = computeLedgerGoalFunding([capped, roof], threeMonths);
    expect(funded).toEqual({ groceries: 220, roof: 80 });
  });
});
