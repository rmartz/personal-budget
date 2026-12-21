import { describe, expect, it } from "vitest";

import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import type { FirebaseBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { moveGoalWithFunding } from "@/lib/goal-move-with-funding";
import type { StoredUserData } from "@/lib/user-data";

function makeStoredTransaction(
  type: "deposit" | "expense",
  date: string,
  amount: number,
) {
  return {
    type,
    date,
    amount,
    description: type === "deposit" ? "Paycheck" : "Groceries",
    createdAt: `${date}T12:00:00.000Z`,
    order: "V",
  };
}

function makeGoal(
  name: string,
  targetAmount: number,
  priority: number,
  extra: Partial<FirebaseBudgetLedgerSavingsGoal> = {},
): FirebaseBudgetLedgerSavingsGoal {
  return { name, targetAmount, priority, ...extra };
}

/** Moves `goalId` out of ledger "home" into ledger "away" on `movedAt`. */
function moveOut(
  data: StoredUserData,
  goalId: string,
  movedAt: string,
  tombstoneId = `${goalId}-left`,
  fromLedgerId = "home",
  toLedgerId = "away",
): StoredUserData {
  const goal = data.budgetLedgerSavingsGoals?.[fromLedgerId]?.[goalId];
  if (goal === undefined) throw new Error(`No ${goalId}`);
  const result = moveGoalWithFunding(data, {
    goalId,
    movedAt,
    tombstoneId,
    transferOutId: `out-${tombstoneId}`,
    transferInId: `in-${tombstoneId}`,
    now: new Date(`${movedAt}T12:00:00.000Z`),
    fromLedgerId,
    toLedgerId,
    name: goal.name,
    targetAmount: goal.targetAmount,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

function replayHome(data: StoredUserData) {
  return computeLedgerGoalFunding(
    parseCollection(
      "budgetLedgerSavingsGoals/home",
      data.budgetLedgerSavingsGoals?.["home"],
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, "home", entry),
    ),
    parseCollection(
      "budgetLedgerTransactions/home",
      data.budgetLedgerTransactions?.["home"],
      (id, entry) => firebaseToBudgetLedgerTransaction(id, "home", entry),
    ),
  );
}

describe("moveGoalWithFunding — a move on the day another goal closes", () => {
  const before: StoredUserData = {
    budgetLedgerSavingsGoals: {
      home: {
        roof: makeGoal("Roof", 1000, 1),
        bike: makeGoal("Bike", 1000, 2),
        cot: makeGoal("Cot", 300, 3, { closedAt: "2026-02-01" }),
      },
    },
    budgetLedgerTransactions: {
      home: {
        pay: makeStoredTransaction("deposit", "2026-01-05", 900),
        food: makeStoredTransaction("expense", "2026-01-10", 100),
      },
    },
  };
  const after = moveOut(before, "bike", "2026-02-01");

  it("leaves the other goal's funding as it was", () => {
    expect(replayHome(after).funded["roof"]).toBe(
      replayHome(before).funded["roof"],
    );
  });

  it("leaves unassigned money as it was", () => {
    expect(replayHome(after).unassigned).toBe(replayHome(before).unassigned);
  });
});

describe("moveGoalWithFunding — a move on the day other goals were created", () => {
  const before: StoredUserData = {
    budgetLedgerSavingsGoals: {
      home: {
        g1: makeGoal("One", 100_000, 1, { createdAt: "2026-01-10" }),
        g3: makeGoal("Three", 100_000, 2, { createdAt: "2026-01-13" }),
        g5: makeGoal("Five", 100_000, 3, { createdAt: "2026-01-13" }),
      },
    },
    budgetLedgerTransactions: {
      home: {
        pay: makeStoredTransaction("deposit", "2026-01-12", 443.81),
        bonus: makeStoredTransaction("deposit", "2026-01-13", 93.63),
      },
    },
  };
  const after = moveOut(before, "g5", "2026-01-13");

  it("leaves the other goals' funding as it was", () => {
    const { funded } = replayHome(before);
    expect(replayHome(after).funded).toMatchObject({
      g1: funded["g1"],
      g3: funded["g3"],
    });
  });
});

describe("moveGoalWithFunding — a leftover cent between equal priorities", () => {
  // Ids like the push keys the app stores: the record left behind sorts
  // after the goals that were already there.
  const before: StoredUserData = {
    budgetLedgerSavingsGoals: {
      home: {
        "-A-bike": makeGoal("Bike", 100_000, 1),
        "-A-car": makeGoal("Car", 100_000, 1),
      },
    },
    budgetLedgerTransactions: {
      home: { pay: makeStoredTransaction("deposit", "2026-01-05", 1.01) },
    },
  };
  const after = moveOut(before, "-A-bike", "2026-02-01", "-B-bike");

  it("leaves the other goal's funding as it was", () => {
    expect(replayHome(after).funded["-A-car"]).toBe(
      replayHome(before).funded["-A-car"],
    );
  });

  it("leaves unassigned money as it was", () => {
    expect(replayHome(after).unassigned).toBe(replayHome(before).unassigned);
  });
});

describe("moveGoalWithFunding — a move on the day another goal arrives over its target", () => {
  // Xen arrives from "elsewhere" with 600 against a 400 target, so 200 is
  // shared; yak leaves the same day.
  const start: StoredUserData = {
    budgetLedgerSavingsGoals: {
      elsewhere: { xen: makeGoal("Xen", 1000, 1) },
      home: {
        roof: makeGoal("Roof", 100_000, 1),
        yak: makeGoal("Yak", 100_000, 2),
      },
    },
    budgetLedgerTransactions: {
      elsewhere: { pay: makeStoredTransaction("deposit", "2026-01-05", 600) },
    },
  };
  const arrived = moveGoalWithFunding(start, {
    goalId: "xen",
    movedAt: "2026-02-01",
    tombstoneId: "xen-left",
    transferOutId: "out-xen",
    transferInId: "in-xen",
    now: new Date("2026-02-01T09:00:00.000Z"),
    fromLedgerId: "elsewhere",
    toLedgerId: "home",
    name: "Xen",
    targetAmount: 400,
  });
  if (!arrived.ok) throw new Error(arrived.reason);
  const before = arrived.data;
  const after = moveOut(before, "yak", "2026-02-01");

  it("leaves the other goal's funding as it was", () => {
    expect(replayHome(after).funded["roof"]).toBe(
      replayHome(before).funded["roof"],
    );
  });

  it("leaves unassigned money as it was", () => {
    expect(replayHome(after).unassigned).toBe(replayHome(before).unassigned);
  });
});
