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
const records = [{ id: "sofa", name: "Sofa" }];
const unknownName = "Gone";

describe("earmarkChoiceFor", () => {
  it("offers a plain deposit the open goals", () => {
    expect(
      earmarkChoiceFor([italy, bike], makeTransaction(), records, unknownName),
    ).toEqual({ goals: [italy, bike], initialGoalId: undefined });
  });

  it("starts from the goal the deposit is for", () => {
    expect(
      earmarkChoiceFor(
        [italy, bike],
        makeTransaction({ goalId: "bike" }),
        records,
        unknownName,
      ).initialGoalId,
    ).toBe("bike");
  });

  it("keeps a goal no longer open on offer, first, by its name", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ goalId: "sofa" }),
        records,
        unknownName,
      ).goals,
    ).toEqual([{ id: "sofa", name: "Sofa", kind: "goal" }, italy]);
  });

  it("names a goal no longer in the ledger as unknown", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ goalId: "moved" }),
        records,
        unknownName,
      ).goals?.[0]?.name,
    ).toBe(unknownName);
  });

  it("starts from the deposit's goal while goals load, with no picker", () => {
    expect(
      earmarkChoiceFor(
        undefined,
        makeTransaction({ goalId: "bike" }),
        records,
        unknownName,
      ),
    ).toEqual({ initialGoalId: "bike" });
  });

  it("offers nothing to an expense", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ type: BudgetLedgerTransactionType.Expense }),
        records,
        unknownName,
      ),
    ).toEqual({});
  });

  it("offers nothing to a starting balance", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ kind: "startingBalance" }),
        records,
        unknownName,
      ),
    ).toEqual({});
  });

  it("offers nothing to a goal transfer's deposit half", () => {
    expect(
      earmarkChoiceFor(
        [italy],
        makeTransaction({ goalId: "italy", transferId: "move-1" }),
        records,
        unknownName,
      ),
    ).toEqual({});
  });

  it("offers nothing to a deposit for all goals in a ledger with none open", () => {
    expect(
      earmarkChoiceFor([], makeTransaction(), records, unknownName),
    ).toEqual({});
  });
});
