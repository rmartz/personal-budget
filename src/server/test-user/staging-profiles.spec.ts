import { describe, expect, it } from "vitest";

import {
  firebaseToHoldingValue,
  holdingValueKey,
} from "@/lib/firebase/schema/holding-values";
import { firebaseToInvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { firebaseToReconciliation } from "@/lib/firebase/schema/reconciliations";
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
