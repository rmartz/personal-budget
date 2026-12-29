import { describe, expect, it } from "vitest";

import {
  accountReferences,
  ROLES_ON_DELETE,
  rolesLeaving,
} from "@/lib/accounts/account-roles";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

describe("rolesLeaving", () => {
  it.each([
    [ShortTerm, ShortTerm, []],
    [ShortTerm, Reserve, ["paying"]],
    [Reserve, LongTerm, ["reserve"]],
    [LongTerm, ShortTerm, []],
    [undefined, ShortTerm, ["reserve"]],
  ])("moving from %s to %s gives up %j", (from, to, expected) => {
    expect(rolesLeaving(from, to)).toEqual(expected);
  });
});

describe("accountReferences", () => {
  const bills = [
    { id: "rent", name: "Rent", payingAccountId: "acct" },
    { id: "gym", name: "Gym", payingAccountId: "other" },
  ];
  const cards = [
    { id: "rewards", name: "Rewards", payingAccountId: "acct" },
    { id: "travel", name: "Travel", reserveAccountId: "acct" },
  ];

  it("names everything that names the account on delete", () => {
    expect(accountReferences("acct", ROLES_ON_DELETE, bills, cards)).toEqual({
      bills: ["Rent"],
      cards: ["Rewards"],
      reserveCards: ["Travel"],
    });
  });

  it("names only the reserves it holds", () => {
    expect(accountReferences("acct", ["reserve"], bills, cards)).toEqual({
      bills: [],
      cards: [],
      reserveCards: ["Travel"],
    });
  });

  it("names nothing for no roles", () => {
    expect(accountReferences("acct", [], bills, cards)).toEqual({
      bills: [],
      cards: [],
      reserveCards: [],
    });
  });
});
