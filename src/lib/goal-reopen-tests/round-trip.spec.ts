import { describe, expect, it } from "vitest";

import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { closeGoalAmong } from "@/lib/goal-closing";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import type { StoredUserData } from "@/lib/goal-move-with-funding";
import {
  type CancelledPurchase,
  reopenGoalCancellingPurchase,
} from "@/lib/goal-reopen";

/** Two deposits; a single-purchase goal ahead of a multi-purchase one. */
const NEVER_BOUGHT: StoredUserData = {
  budgetLedgerSavingsGoals: {
    fun: {
      concert: {
        name: "Concert",
        targetAmount: 150,
        priority: 1,
        kind: "single",
        createdAt: "2026-01-01",
      },
      trip: {
        name: "Trip",
        targetAmount: 900,
        priority: 2,
        kind: "multi",
        createdAt: "2026-01-01",
      },
    },
  },
  budgetLedgerTransactions: {
    fun: {
      "tx-feb": {
        type: "deposit",
        date: "2026-02-01",
        amount: 500,
        description: "Pay",
        createdAt: "2026-02-01T10:00:00.000Z",
        order: "V",
      },
      "tx-mar": {
        type: "deposit",
        date: "2026-03-01",
        amount: 300,
        description: "Pay",
        createdAt: "2026-03-01T10:00:00.000Z",
        order: "V",
      },
    },
  },
};

const PURCHASE: CancelledPurchase = {
  amount: 145,
  date: "2026-02-21",
  description: "Front row",
  notes: "Gate B",
};

/** Records the concert's purchase on `today`, as `purchaseGoal` does. */
function record(
  data: StoredUserData,
  purchase: CancelledPurchase,
  ids: { purchaseId: string; transactionId: string },
  today: string,
): StoredUserData {
  const goals = rewriteLedgerGoals(
    data.budgetLedgerSavingsGoals?.["fun"] ?? {},
    "fun",
    (current) =>
      closeGoalAmong(
        current.map((g) =>
          g.id === "concert"
            ? {
                ...g,
                purchases: [
                  ...g.purchases,
                  {
                    id: ids.purchaseId,
                    amount: purchase.amount,
                    date: purchase.date,
                    transactionId: ids.transactionId,
                  },
                ],
              }
            : g,
        ),
        "concert",
        purchase.date,
      ),
    today,
  );
  if (goals === undefined) throw new Error("The purchase was refused");
  return {
    budgetLedgerSavingsGoals: {
      fun: goals as StoredGoalsByLedger[string],
    },
    budgetLedgerTransactions: {
      fun: {
        ...data.budgetLedgerTransactions?.["fun"],
        [ids.transactionId]: {
          type: "expense",
          date: purchase.date,
          amount: purchase.amount,
          description: purchase.description,
          notes: purchase.notes,
          createdAt: `${today}T10:00:00.000Z`,
          order: "V",
          goalId: "concert",
        },
      },
    },
  };
}

function funding(data: StoredUserData) {
  return computeLedgerGoalFunding(
    Object.entries(data.budgetLedgerSavingsGoals?.["fun"] ?? {}).map(
      ([id, entry]) => firebaseToBudgetLedgerSavingsGoal(id, "fun", entry),
    ),
    Object.entries(data.budgetLedgerTransactions?.["fun"] ?? {}).map(
      ([id, entry]) => firebaseToBudgetLedgerTransaction(id, "fun", entry),
    ),
  );
}

function reopen(data: StoredUserData) {
  const result = reopenGoalCancellingPurchase(data, {
    ledgerId: "fun",
    goalId: "concert",
    reopenedAt: "2026-04-01",
  });
  if (!result.ok || result.cancelled === undefined) {
    throw new Error("The reopen was refused");
  }
  return result;
}

const BOUGHT = record(
  NEVER_BOUGHT,
  PURCHASE,
  { purchaseId: "p1", transactionId: "tx-buy" },
  "2026-02-21",
);

describe("reopenGoalCancellingPurchase — funding", () => {
  it("re-derives the ledger as if the purchase had never been made", () => {
    expect(funding(reopen(BOUGHT).data)).toEqual(funding(NEVER_BOUGHT));
  });

  it("restores every goal's funding once the purchase is recorded again on its day", () => {
    const { data, cancelled } = reopen(BOUGHT);
    const again = record(
      data,
      cancelled ?? PURCHASE,
      { purchaseId: "p2", transactionId: "tx-again" },
      "2026-04-01",
    );
    expect(funding(again)).toEqual(funding(BOUGHT));
  });
});
