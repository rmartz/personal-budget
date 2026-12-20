import { describe, expect, it } from "vitest";

import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { moveGoalWithFunding } from "@/lib/goal-move-with-funding";

/** A ledger whose bike goal, outranked by its roof, moves away with a gift. */
function movedWithGift() {
  const goal = { targetAmount: 800, createdAt: "2026-01-01" };
  const result = moveGoalWithFunding(
    {
      budgetLedgerSavingsGoals: {
        from: {
          roof: { ...goal, name: "Roof", priority: 1 },
          bike: { ...goal, name: "Bike", priority: 2 },
        },
      },
      budgetLedgerTransactions: {
        from: {
          gift: {
            type: "deposit",
            date: "2026-01-05",
            amount: 300,
            description: "Gift",
            createdAt: "2026-01-05T12:00:00.000Z",
            order: "V",
            goalId: "bike",
          },
        },
      },
    },
    {
      goalId: "bike",
      movedAt: "2026-05-04",
      tombstoneId: "bike-old",
      transferOutId: "tx-out",
      transferInId: "tx-in",
      now: new Date("2026-05-04T12:00:00.000Z"),
      fromLedgerId: "from",
      toLedgerId: "to",
      name: "Bike",
      targetAmount: 800,
    },
  );
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

describe("moveGoalWithFunding — a goal with an earmarked deposit", () => {
  it("moves the earmarked funding with the goal", () => {
    expect(
      movedWithGift().budgetLedgerTransactions?.["to"]?.["tx-in"],
    ).toMatchObject({ amount: 300 });
  });

  it("leaves the old ledger's other goals as they were", () => {
    const data = movedWithGift();
    const { funded } = computeLedgerGoalFunding(
      parseCollection(
        data.budgetLedgerSavingsGoals?.["from"] ?? {},
        (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, "from", entry),
      ),
      parseCollection(
        data.budgetLedgerTransactions?.["from"] ?? {},
        (id, entry) => firebaseToBudgetLedgerTransaction(id, "from", entry),
      ),
    );
    expect(funded).toEqual({ roof: 0, "bike-old": 300 });
  });
});
