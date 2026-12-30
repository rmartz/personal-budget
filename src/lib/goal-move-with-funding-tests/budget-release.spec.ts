import { describe, expect, it } from "vitest";

import { moveGoalWithFunding } from "@/lib/goal-move-with-funding";

function stored(type: "deposit" | "expense", date: string, amount: number) {
  return {
    amount,
    createdAt: `${date}T12:00:00.000Z`,
    date,
    description: "Sample",
    order: "V",
    type,
  };
}

/** The transfer in of a goal moved on `movedAt`, beside `budget`. */
function movedIn(
  budget: Record<string, unknown>,
  movedAt: string,
  deposited = 200,
) {
  const result = moveGoalWithFunding(
    {
      budgetLedgerSavingsGoals: {
        from: {
          food: {
            createdAt: "2027-01-01",
            name: "Food",
            priority: 1,
            refills: true,
            targetAmount: 0,
            ...budget,
          },
          trip: {
            createdAt: "2027-01-01",
            name: "Trip",
            priority: 2,
            targetAmount: 5000,
          },
        },
        to: { roof: { name: "Roof", priority: 1, targetAmount: 9000 } },
      },
      budgetLedgerTransactions: {
        from: {
          pay: stored("deposit", "2027-01-04", deposited),
          shop: {
            ...stored("expense", "2027-01-05", 40),
            goalId: "food",
          },
        },
      },
    },
    {
      fromLedgerId: "from",
      goalId: "trip",
      movedAt,
      name: "Trip",
      now: new Date(`${movedAt}T12:00:00.000Z`),
      targetAmount: 5000,
      toLedgerId: "to",
      tombstoneId: "trip-old",
      transferInId: "tx-in",
      transferOutId: "tx-out",
    },
  );
  if (!result.ok) throw new Error(result.reason);
  return result.data.budgetLedgerTransactions?.["to"]?.["tx-in"];
}

describe("moveGoalWithFunding — money a budget let go since the last transaction", () => {
  it("brings what a monthly budget let go on the 1st", () => {
    // $100 for January and $100 for February: January's unspent $60 goes on.
    expect(movedIn({ monthlyAmount: 100 }, "2027-02-03")).toMatchObject({
      amount: 60,
    });
  });

  it("brings what a weekly budget let go when its week started", () => {
    // The $83.02 the budget didn't collect, and the $60 its first week left
    // on Monday the 11th, with nothing recorded since the 5th.
    expect(
      movedIn(
        {
          cadence: { anchorOn: "2027-01-04", every: 1, unit: "week" },
          createdAt: "2027-01-04",
          openingAmount: 482.16,
          periodAmount: 100,
        },
        "2027-01-13",
        1000,
      ),
    ).toMatchObject({ amount: 143.02 });
  });
});
