import { describe, expect, it } from "vitest";

import {
  makeDeposit,
  makeOpenGoal,
  recordConcert,
  reopenConcert,
} from "@/lib/goal-reopen-tests/fixtures";
import { deleteTransactionCancellingPurchase } from "@/lib/transaction-delete";
import type { StoredUserData } from "@/lib/user-data";

/** The concert, with a $20 deposit already paid, closed by its last purchase. */
const BOUGHT: StoredUserData = recordConcert(
  {
    budgetLedgerSavingsGoals: {
      fun: {
        concert: {
          ...makeOpenGoal("Concert", 150, 1),
          purchases: {
            early: {
              amount: 20,
              date: "2026-02-10",
              transactionId: "tx-early",
            },
          },
        },
      },
    },
    budgetLedgerTransactions: {
      fun: {
        "tx-feb": makeDeposit("2026-02-01", 500),
        "tx-early": {
          type: "expense",
          date: "2026-02-10",
          amount: 20,
          description: "Booking fee",
          createdAt: "2026-02-10T10:00:00.000Z",
          order: "V",
          goalId: "concert",
        },
      },
    },
  },
  { amount: 125, date: "2026-02-21", description: "Front row", notes: "" },
  { purchaseId: "p1", transactionId: "tx-buy" },
  "2026-02-21",
);

const concertOf = (data: StoredUserData) =>
  data.budgetLedgerSavingsGoals?.["fun"]?.["concert"];

describe("reopening a goal closed by its last of several purchases", () => {
  const reopened = reopenConcert(BOUGHT, "2026-04-01").data;

  it("cancels only the purchase it closed on", () => {
    expect(Object.keys(concertOf(reopened)?.purchases ?? {})).toEqual([
      "early",
    ]);
  });

  it("keeps the earlier purchase's expense", () => {
    expect(
      Object.keys(reopened.budgetLedgerTransactions?.["fun"] ?? {}),
    ).toEqual(["tx-feb", "tx-early"]);
  });
});

describe("deleting an earlier purchase of a goal closed by a later one", () => {
  const deleting = (closedGoal?: "reopen") =>
    deleteTransactionCancellingPurchase(BOUGHT, {
      ledgerId: "fun",
      transactionId: "tx-early",
      deletedOn: "2026-04-01",
      closedGoal,
    });

  it("keeps the goal closed unless asked", () => {
    expect(concertOf(deleting())?.closedAt).toBe("2026-02-21");
  });

  it("reopens the goal keeping the purchase it closed on", () => {
    expect(Object.keys(concertOf(deleting("reopen"))?.purchases ?? {})).toEqual(
      ["p1"],
    );
  });

  it("reopens the goal as closed by no purchase", () => {
    expect(concertOf(deleting("reopen"))?.closedByPurchase).toBeUndefined();
  });
});
