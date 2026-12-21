import { describe, expect, it } from "vitest";

import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { moveGoalWithFunding } from "@/lib/goal-move-with-funding";
import type { StoredUserData } from "@/lib/user-data";

// A bike saved with $800 already when its ledger had only $500 free (#849).
const data: StoredUserData = {
  budgetLedgerSavingsGoals: {
    from: {
      bike: {
        name: "Bike",
        targetAmount: 1000,
        priority: 1,
        createdAt: "2026-01-02",
        openingAmount: 800,
      },
    },
    to: {},
  },
  budgetLedgerTransactions: {
    from: {
      pay: {
        type: "deposit",
        date: "2026-01-01",
        amount: 500,
        description: "Paycheck",
        createdAt: "2026-01-01T12:00:00.000Z",
        order: "V",
      },
    },
  },
};

function movedData(): StoredUserData {
  const result = moveGoalWithFunding(data, {
    goalId: "bike",
    movedAt: "2026-05-04",
    tombstoneId: "bike-old",
    transferOutId: "tx-out",
    transferInId: "tx-in",
    now: new Date("2026-05-04T12:00:00.000Z"),
    fromLedgerId: "from",
    toLedgerId: "to",
    name: "Bike",
    targetAmount: 1000,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

// The owner's call: the move carries what the user said the goal holds.
describe("moveGoalWithFunding — a goal saved past the free money (#849)", () => {
  it("carries its whole funding to the new ledger", () => {
    expect(
      movedData().budgetLedgerTransactions?.["to"]?.["tx-in"],
    ).toMatchObject({ amount: 800 });
  });

  it("leaves the old ledger's unassigned money below zero", () => {
    const after = movedData();
    const goals = parseCollection(
      "budgetLedgerSavingsGoals/from",
      after.budgetLedgerSavingsGoals?.["from"],
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, "from", entry),
    );
    const transactions = parseCollection(
      "budgetLedgerTransactions/from",
      after.budgetLedgerTransactions?.["from"],
      (id, entry) => firebaseToBudgetLedgerTransaction(id, "from", entry),
    );
    expect(computeLedgerGoalFunding(goals, transactions).unassigned).toBe(-300);
  });
});
