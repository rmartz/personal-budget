import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  DAY,
  makeBudget,
  roof,
  savedEarlier,
} from "@/lib/goal-ledger-funding-tests/opening-fixtures";

// Saved without a monthly amount, so a lowered cap limits all it holds and
// can cut its opening within its first month. A carryover cap never does:
// the first month's opening is its allowance (#1156).
const capsAllItHolds = { monthlyAmount: undefined };

describe("computeLedgerGoalFunding — a budget closing after its opening (#1068)", () => {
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
      ...capsAllItHolds,
      targetAmount: 60,
      priorSettings: {
        "2026-03-11": { priority: 2, targetAmount: 60 },
        "2026-03-13": { priority: 2, targetAmount: 20 },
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

  it("gives back nothing more after a first closing that let nothing go", () => {
    // Its cap came down to $20 on 03-11 ($40 to the roof) and it spent $20,
    // so closing on 03-12 lets nothing go. Reopened with its cap at $60, it
    // collects $60 of the 03-14 deposit, which its next closing gives the
    // roof.
    const budget = makeBudget(60, {
      ...capsAllItHolds,
      targetAmount: 60,
      priorSettings: {
        "2026-03-11": { priority: 2, targetAmount: 60 },
        "2026-03-13": { priority: 2, targetAmount: 20 },
      },
      closedAt: "2026-03-15",
      closedPeriods: [{ closedAt: "2026-03-12", reopenedAt: "2026-03-13" }],
    });
    const { unassigned } = computeLedgerGoalFunding(
      [roof(), budget],
      [
        savedEarlier(100),
        makeExpense("2026-03-11", 20, { goalId: "fuel" }),
        makeDeposit("2026-03-14", 100),
      ],
    );
    expect(unassigned).toBe(40);
  });

  it("never gives back opening money a lowered cap gave the goals", () => {
    // Its cap came down to $20 on 03-11 ($40 of its opening to the roof),
    // then back up to $60 on 03-12. It collects $40 of the 03-13 deposit
    // and closes on 03-14, holding $20 of its opening.
    const budget = makeBudget(60, {
      ...capsAllItHolds,
      targetAmount: 60,
      priorSettings: {
        "2026-03-11": { priority: 2, targetAmount: 60 },
        "2026-03-12": { priority: 2, targetAmount: 20 },
      },
      closedAt: "2026-03-14",
    });
    const { unassigned } = computeLedgerGoalFunding(
      [roof(), budget],
      [savedEarlier(100), makeDeposit("2026-03-13", 100)],
    );
    expect(unassigned).toBe(60);
  });

  it("gives back the same whatever month its cap came down in", () => {
    // It holds $60 of its opening and $60 collected on 03-12. Its cap comes
    // down to $60 on 04-05, cutting what it collected first, and it closes
    // on 04-10 giving its $60 opening back.
    const budget = makeBudget(60, {
      targetAmount: 60,
      priorSettings: {
        "2026-04-05": { priority: 2, targetAmount: 300, monthlyAmount: 60 },
      },
      closedAt: "2026-04-10",
    });
    const { unassigned } = computeLedgerGoalFunding(
      [roof(), budget],
      [savedEarlier(100), makeDeposit("2026-03-12", 100)],
    );
    expect(unassigned).toBe(100);
  });
});
