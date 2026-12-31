import { describe, expect, it } from "vitest";

import { shiftIsoMonth } from "@/lib/dates";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  firebaseToHoldingValue,
  holdingValueKey,
} from "@/lib/firebase/schema/holding-values";
import { firebaseToInvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { firebaseToReconciliation } from "@/lib/firebase/schema/reconciliations";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { buildProfiles } from "@/server/test-user/staging-profiles";

const reconciliations = Object.entries(buildProfiles().active.reconciliations);

describe("the active profile's reconciliations", () => {
  it.each(reconciliations)("reads %s", (month, stored) => {
    expect(() => firebaseToReconciliation(month, stored)).not.toThrow();
  });

  it("has several closed months", () => {
    expect(
      reconciliations.filter(
        ([month, stored]) =>
          firebaseToReconciliation(month, stored).closed !== undefined,
      ),
    ).toHaveLength(9);
  });
});

describe("the active profile's holding history", () => {
  const { holdingValues, investmentTrades } = buildProfiles().active;

  it.each(Object.entries(holdingValues))("reads value %s", (id, stored) => {
    expect(() => firebaseToHoldingValue(id, stored)).not.toThrow();
  });

  it.each(Object.entries(investmentTrades))("reads trade %s", (id, stored) => {
    expect(() => firebaseToInvestmentTrade(id, stored)).not.toThrow();
  });

  it("keys each value by its day and holding", () => {
    expect(
      Object.entries(holdingValues).every(
        ([id, { date, holdingId }]) => id === holdingValueKey(date, holdingId),
      ),
    ).toBe(true);
  });
});

describe("the active profile's Household ledger (#1291)", () => {
  const { budgetLedgerSavingsGoals, budgetLedgerTransactions } =
    buildProfiles().active;
  const goals = Object.entries(budgetLedgerSavingsGoals.household).map(
    ([id, stored]) =>
      firebaseToBudgetLedgerSavingsGoal(id, "household", stored),
  );
  const transactions = Object.entries(budgetLedgerTransactions.household).map(
    ([id, stored]) =>
      firebaseToBudgetLedgerTransaction(id, "household", stored),
  );

  it("funds the Bill due this month, then the Budget, then the other Bill's share and next month", () => {
    const month = transactions[0]?.date.slice(0, 7) ?? "";
    const { collected } = computeLedgerGoalFunding(goals, transactions);
    expect(collected).toEqual({
      groceries: [{ amount: 533.96, month }],
      phone: [
        { amount: 130.45, month },
        { amount: 10.59, month: shiftIsoMonth(month, 1) },
      ],
      water: [{ amount: 30, month }],
    });
  });
});
