import { describe, expect, it } from "vitest";

import { earmarkChoiceFor } from "@/lib/earmarks/earmark-choice";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

function makeTransaction(
  fields: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx",
    ledgerId: "ledger",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-03-20",
    amount: 500,
    description: "Bonus",
    createdAt: new Date("2026-03-20T12:00:00.000Z"),
    order: "V",
    ...fields,
  };
}

const italy = { id: "italy", name: "Italy" };
const bike = { id: "bike", name: "Bike" };
const current = (goalId: string) => ({ id: goalId, name: "Gone" });

describe("earmarkChoiceFor", () => {
  it("offers a plain deposit the open goals", () => {
    expect(earmarkChoiceFor([italy, bike], makeTransaction(), current)).toEqual(
      { goals: [italy, bike], initialGoalId: undefined },
    );
  });

  it("starts from the goal the deposit is for", () => {
    expect(
      earmarkChoiceFor(
        [italy, bike],
        makeTransaction({ goalId: "bike" }),
        current,
      ).initialGoalId,
    ).toBe("bike");
  });

  it("keeps a goal no longer open on offer, first", () => {
    expect(
      earmarkChoiceFor([italy], makeTransaction({ goalId: "sofa" }), current)
        .goals,
    ).toEqual([{ id: "sofa", name: "Gone" }, italy]);
  });

  it("offers nothing to an expense", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ type: BudgetLedgerTransactionType.Expense }),
        current,
      ),
    ).toEqual({});
  });

  it("offers nothing to a goal transfer's deposit half", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ goalId: "italy", transferId: "move-1" }),
        current,
      ),
    ).toEqual({});
  });

  it("offers nothing to a deposit for all goals in a ledger with none open", () => {
    expect(earmarkChoiceFor([], makeTransaction(), current)).toEqual({});
  });
});
