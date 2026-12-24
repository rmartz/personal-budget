import { describe, expect, it } from "vitest";

import { chosenPayingAccount } from "@/lib/credit-cards/paying-account";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const checking = {
  id: "checking",
  name: "Pursue Checking",
  tier: ReconciliationAccountTier.ShortTerm,
};
const savings = {
  id: "savings",
  name: "Thrift Savings",
  tier: ReconciliationAccountTier.Reserve,
};

describe("chosenPayingAccount", () => {
  it("finds the chosen Everyday account", () => {
    expect(
      chosenPayingAccount({ payingAccountId: "checking" }, [checking, savings]),
    ).toBe(checking);
  });

  it("finds none when none is chosen", () => {
    expect(chosenPayingAccount({}, [checking])).toBeUndefined();
  });

  it("finds none when the chosen account is no longer in Everyday", () => {
    expect(
      chosenPayingAccount({ payingAccountId: "savings" }, [checking, savings]),
    ).toBeUndefined();
  });
});
