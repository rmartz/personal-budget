import { describe, expect, it } from "vitest";

import { firebaseToCreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  firebaseToReconciliationAccount,
  ReconciliationAccountTier,
  reconciliationAccountToFirebase,
} from "@/lib/firebase/schema/reconciliation-accounts";

describe("createdMonth", () => {
  it("is stored with a new record", () => {
    expect(
      reconciliationAccountToFirebase({
        createdMonth: "2026-12",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      }).createdMonth,
    ).toBe("2026-12");
  });

  it("is left out of a record that has none", () => {
    expect(
      reconciliationAccountToFirebase({
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      }),
    ).not.toHaveProperty("createdMonth");
  });

  it("is read back from a stored record", () => {
    expect(
      firebaseToCreditCard("card-1", {
        createdMonth: "2026-12",
        name: "Rewards Card",
      }).createdMonth,
    ).toBe("2026-12");
  });

  it("refuses a stored value that isn't a month", () => {
    expect(() =>
      firebaseToReconciliationAccount("acct-1", {
        createdMonth: "December",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      }),
    ).toThrow();
  });
});
