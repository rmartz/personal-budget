import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { tierBillAccountId } from "@/lib/reconciliation/account-slots";
import { calculateAccountTargets } from "@/lib/reconciliation/account-targets";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import { cardPayments } from "@/lib/reconciliation/card-payments";

// Everyday's unassigned bills always sit on the Primary account (#1212),
// whether the user chose it or Reconcile inferred it.

const { Reserve, ShortTerm } = ReconciliationAccountTier;

// Pursue holds the most, but Thrift's float gives it the higher target, so
// Reconcile infers Thrift as the Primary account.
const pursue = { id: "pursue", name: "Pursue Checking", tier: ShortTerm };
const thrift = {
  id: "thrift",
  name: "Thrift Checking",
  targetFloat: 1500,
  tier: ShortTerm,
};
const alley = { id: "alley", name: "Alley Savings", tier: Reserve };
const ACCOUNTS = [pursue, thrift, alley];
const BALANCES = { alley: 3000, pursue: 3000, thrift: 100 };

const rewards = { id: "rewards", name: "Rewards Card" };
const CARD_BALANCES = { rewards: { statementBalance: 200 } };
const TIERS = { longTerm: 0, reserve: 0, shortTerm: 1700 };

function targets(chosenPrimaryAccountId?: string) {
  return calculateAccountTargets({
    accountBalances: BALANCES,
    accounts: ACCOUNTS,
    ...(chosenPrimaryAccountId !== undefined ? { chosenPrimaryAccountId } : {}),
    expenseAmounts: {},
    expenses: cardExpenses([rewards], CARD_BALANCES),
    plannedTargets: TIERS,
    recommendedInvestment: 0,
    tierTargets: TIERS,
  });
}

function paysOf(result: ReturnType<typeof targets>, id: string) {
  return result.accountTargets.find((t) => t.accountId === id)?.pays;
}

describe("Everyday's anchor — an inferred Primary account", () => {
  it("infers the account with the higher target, not the larger balance", () => {
    expect(targets().primaryAccountId).toBe("thrift");
  });

  it("puts an unassigned bill on the inferred Primary account", () => {
    expect(paysOf(targets(), "thrift")).toBe(200);
  });

  it("leaves the larger balance paying nothing", () => {
    expect(paysOf(targets(), "pursue")).toBe(0);
  });

  it("names the same payer on Reconcile's card line", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: CARD_BALANCES,
      cards: [rewards],
      primaryAccountId: targets().primaryAccountId,
    });
    expect(payment?.accountId).toBe("thrift");
  });
});

describe("Everyday's anchor — a chosen Primary account", () => {
  it("puts an unassigned bill on the chosen Primary account", () => {
    expect(paysOf(targets("pursue"), "pursue")).toBe(200);
  });

  it("reports the chosen account as the Primary", () => {
    expect(targets("pursue").primaryAccountId).toBe("pursue");
  });

  it("names the chosen account as the bill's payer", () => {
    expect(tierBillAccountId({}, ShortTerm, ACCOUNTS, BALANCES, "pursue")).toBe(
      "pursue",
    );
  });
});

describe("Everyday's anchor — one Everyday account", () => {
  it("is that account, which is the Primary", () => {
    const result = calculateAccountTargets({
      accountBalances: { alley: 3000, pursue: 100 },
      accounts: [pursue, alley],
      expenseAmounts: {},
      expenses: cardExpenses([rewards], CARD_BALANCES),
      plannedTargets: TIERS,
      recommendedInvestment: 0,
      tierTargets: TIERS,
    });
    expect(paysOf(result, result.primaryAccountId)).toBe(200);
  });
});

describe("cardPayments — whether the Primary account is known", () => {
  it("knows it once Reconcile has inferred it", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: CARD_BALANCES,
      cards: [rewards],
      primaryAccountId: "thrift",
    });
    expect(payment?.primaryKnown).toBe(true);
  });

  it("doesn't know it before Reconcile can infer it", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: CARD_BALANCES,
      cards: [rewards],
    });
    expect(payment?.primaryKnown).toBe(false);
  });
});
