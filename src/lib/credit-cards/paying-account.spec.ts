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

  it("names the only Everyday account when none is chosen", () => {
    expect(cardPayer({}, [pursue, savings])).toEqual({
      account: pursue,
      kind: "account",
    });
  });

  it("is any Everyday account when several could pay", () => {
    expect(cardPayer({}, [pursue, thrift])).toEqual({ kind: "any" });
  });

  it("is any Everyday account when the chosen one left Everyday", () => {
    expect(
      cardPayer({ payingAccountId: "savings" }, [pursue, thrift, savings]),
    ).toEqual({ kind: "any" });
  });

  it("is none with no Everyday account", () => {
    expect(cardPayer({ payingAccountId: "savings" }, [savings])).toEqual({
      kind: "none",
    });
  });
});
