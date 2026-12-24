import { describe, expect, it } from "vitest";

import { cardPayer } from "@/lib/credit-cards/paying-account";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const pursue = {
  id: "pursue",
  name: "Pursue Checking",
  tier: ReconciliationAccountTier.ShortTerm,
};
const thrift = {
  id: "thrift",
  name: "Thrift Checking",
  tier: ReconciliationAccountTier.ShortTerm,
};
const savings = {
  id: "savings",
  name: "Alley Savings",
  tier: ReconciliationAccountTier.Reserve,
};

describe("cardPayer", () => {
  it("names the chosen Everyday account", () => {
    expect(
      cardPayer({ payingAccountId: "thrift" }, [pursue, thrift, savings]),
    ).toEqual({ account: thrift, kind: "account" });
  });

  it("is the only Everyday account, as Primary, when none is chosen", () => {
    expect(cardPayer({}, [pursue, savings])).toEqual({
      account: pursue,
      kind: "primary",
    });
  });

  it("is the Primary account when several could pay", () => {
    expect(cardPayer({}, [pursue, thrift], "thrift")).toEqual({
      account: thrift,
      kind: "primary",
    });
  });

  it("is an unnamed Primary before Reconcile has picked one", () => {
    expect(cardPayer({}, [pursue, thrift])).toEqual({ kind: "primary" });
  });

  it("is the Primary account when the chosen one left Everyday", () => {
    expect(
      cardPayer(
        { payingAccountId: "savings" },
        [pursue, thrift, savings],
        "pursue",
      ),
    ).toEqual({ account: pursue, kind: "primary" });
  });

  it("is none with no Everyday account", () => {
    expect(cardPayer({ payingAccountId: "savings" }, [savings])).toEqual({
      kind: "none",
    });
  });
});
