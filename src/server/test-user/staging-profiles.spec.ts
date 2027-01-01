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
import { SEED_DAYS } from "@/server/test-user/fixtures";
import { buildProfiles } from "@/server/test-user/staging-profiles";

describe.each(SEED_DAYS)(
  "the active profile's reconciliations on $day",
  ({ now }) => {
    const reconciliations = Object.entries(
      buildProfiles(now).active.reconciliations,
    );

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
  },
);

describe.each(SEED_DAYS)(
  "the active profile's holding history on $day",
  ({ now }) => {
    const { holdingValues, investmentTrades } = buildProfiles(now).active;

    it.each(Object.entries(holdingValues))("reads value %s", (id, stored) => {
      expect(() => firebaseToHoldingValue(id, stored)).not.toThrow();
    });

    it.each(Object.entries(investmentTrades))(
      "reads trade %s",
      (id, stored) => {
        expect(() => firebaseToInvestmentTrade(id, stored)).not.toThrow();
      },
    );

    it("keys each value by its day and holding", () => {
      expect(
        Object.entries(holdingValues).every(
          ([id, { date, holdingId }]) =>
            id === holdingValueKey(date, holdingId),
        ),
      ).toBe(true);
    });
  },
);

/** What each record on the Household ledger has collected, by month. */
function householdCollected(now: Date) {
  const { budgetLedgerSavingsGoals, budgetLedgerTransactions } =
    buildProfiles(now).active;
  return computeLedgerGoalFunding(
    Object.entries(budgetLedgerSavingsGoals.household).map(([id, stored]) =>
      firebaseToBudgetLedgerSavingsGoal(id, "household", stored),
    ),
    Object.entries(budgetLedgerTransactions.household).map(([id, stored]) =>
      firebaseToBudgetLedgerTransaction(id, "household", stored),
    ),
  ).collected;
}

// A weekly Budget saves ahead for months with 5 of its weeks, so what Groceries
// collects, and what that leaves for next month, differ from month to month.
describe("the active profile's Household ledger (#1291)", () => {
  it.each([
    { groceries: 533.96, month: "2026-12", nextPhone: 10.59 },
    { groceries: 520.58, month: "2027-01", nextPhone: 23.97 },
    { groceries: 516.98, month: "2027-02", nextPhone: 27.57 },
  ])(
    "funds the Bill due this month, then the Budget, then the other Bill's share and next month, in $month",
    ({ groceries, month, nextPhone }) => {
      const [year = 0, monthNumber = 1] = month.split("-").map(Number);
      expect(householdCollected(new Date(year, monthNumber - 1, 16))).toEqual({
        groceries: [{ amount: groceries, month }],
        phone: [
          { amount: 130.45, month },
          { amount: nextPhone, month: shiftIsoMonth(month, 1) },
        ],
        water: [{ amount: 30, month }],
      });
    },
  );
});
