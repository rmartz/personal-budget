import { describe, expect, it } from "vitest";

import {
  ANY_EVERYDAY_ACCOUNT,
  availablePaidFrom,
  type ExpensePaidFrom,
  hasPaidFromChoice,
  paidFromFields,
  paidFromOf,
} from "@/lib/expenses/paid-from";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const checking = {
  id: "checking",
  name: "Pursue Checking",
  tier: ReconciliationAccountTier.ShortTerm,
};
const savings = {
  id: "savings",
  name: "Alley Savings",
  tier: ReconciliationAccountTier.Reserve,
};
const rewards = { id: "rewards", name: "Rewards Card" };

const onChecking: ExpensePaidFrom = { accountId: "checking", kind: "account" };
const onSavings: ExpensePaidFrom = { accountId: "savings", kind: "account" };
const onRewards: ExpensePaidFrom = { cardId: "rewards", kind: "card" };

describe("paidFromOf", () => {
  it.each([
    ["a card", { cardId: "rewards" }, onRewards],
    ["an account", { payingAccountId: "checking" }, onChecking],
    ["neither", {}, ANY_EVERYDAY_ACCOUNT],
  ])("reads %s", (_name, stored, expected) => {
    expect(paidFromOf(stored)).toEqual(expected);
  });
});

describe("paidFromFields", () => {
  it.each([
    [onRewards, { cardId: "rewards", payingAccountId: undefined }],
    [onChecking, { cardId: undefined, payingAccountId: "checking" }],
    [ANY_EVERYDAY_ACCOUNT, { cardId: undefined, payingAccountId: undefined }],
  ])("stores %j with the other field cleared", (paidFrom, expected) => {
    expect(paidFromFields(paidFrom)).toEqual(expected);
  });
});

describe("hasPaidFromChoice", () => {
  it.each([
    ["nothing", [], [], false],
    ["an Everyday account", [checking], [], true],
    ["a card", [], [rewards], true],
    ["only an account that isn't Everyday", [savings], [], false],
  ])("given %s", (_name, accounts, cards, expected) => {
    expect(hasPaidFromChoice(accounts, cards)).toBe(expected);
  });
});

describe("availablePaidFrom", () => {
  it.each([
    ["an Everyday account", onChecking, [checking], [rewards], onChecking],
    ["a card", onRewards, [checking], [rewards], onRewards],
    ["a deleted account", onChecking, [], [rewards], ANY_EVERYDAY_ACCOUNT],
    [
      "an account no longer Everyday",
      onSavings,
      [checking, savings],
      [rewards],
      ANY_EVERYDAY_ACCOUNT,
    ],
    ["a deleted card", onRewards, [checking], [], ANY_EVERYDAY_ACCOUNT],
    ["an account before accounts load", onChecking, undefined, [], onChecking],
    ["a card before cards load", onRewards, [], undefined, onRewards],
  ])("gives %s", (_name, paidFrom, accounts, cards, expected) => {
    expect(availablePaidFrom(paidFrom, accounts, cards)).toEqual(expected);
  });
});
