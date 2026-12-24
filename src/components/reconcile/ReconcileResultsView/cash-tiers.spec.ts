import { describe, expect, it } from "vitest";

import {
  foldEmptyTiers,
  tierCashAfterTrades,
} from "@/components/reconcile/ReconcileResultsView/cash-tiers";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const tiers = [
  { current: 3000, label: "Everyday", target: 2500, tier: ShortTerm },
  { current: 8000, label: "Savings", target: 6000, tier: Reserve },
  { current: 0, label: "Long-term", target: 2180, tier: LongTerm },
];

function target(accountId: string, tier: ReconciliationAccountTier) {
  return {
    accountId,
    float: 0,
    holds: 0,
    pays: 0,
    target: 0,
    tier,
  } satisfies AccountTarget;
}

// A tier with no accounts has no cash: only the given tiers keep theirs.
const cashIn = (...withCash: ReconciliationAccountTier[]) =>
  tiers.map((t) => (withCash.includes(t.tier) ? t : { ...t, current: 0 }));

const summary = (rows: ReturnType<typeof foldEmptyTiers>) =>
  rows.map(({ current, target, tier }) => ({ current, target, tier }));

describe("foldEmptyTiers", () => {
  it("keeps every tier that has accounts", () => {
    const targets = [
      target("checking", ShortTerm),
      target("savings", Reserve),
      target("brokerage", LongTerm),
    ];
    expect(foldEmptyTiers(tiers, targets, "checking")).toEqual(tiers);
  });

  it("folds Long-term with no accounts into Savings", () => {
    const targets = [target("checking", ShortTerm), target("savings", Reserve)];
    expect(summary(foldEmptyTiers(tiers, targets, "checking"))).toEqual([
      { current: 3000, target: 2500, tier: ShortTerm },
      { current: 8000, target: 8180, tier: Reserve },
    ]);
  });

  it("folds Long-term into Everyday when Savings has no accounts either", () => {
    const targets = [target("checking", ShortTerm)];
    expect(
      summary(foldEmptyTiers(cashIn(ShortTerm), targets, "checking")),
    ).toEqual([{ current: 3000, target: 10_680, tier: ShortTerm }]);
  });

  it("folds Everyday with no accounts into the primary account's tier", () => {
    const targets = [target("savings", Reserve), target("brokerage", LongTerm)];
    expect(
      summary(foldEmptyTiers(cashIn(Reserve, LongTerm), targets, "brokerage")),
    ).toEqual([
      { current: 8000, target: 6000, tier: Reserve },
      { current: 0, target: 4680, tier: LongTerm },
    ]);
  });

  it("names the tiers a tier includes", () => {
    const targets = [target("checking", ShortTerm)];
    expect(foldEmptyTiers(tiers, targets, "checking")[0]?.includes).toEqual([
      "Savings",
      "Long-term",
    ]);
  });

  it("doesn't name a folded tier whose target is nothing", () => {
    const targets = [target("checking", ShortTerm), target("savings", Reserve)];
    const empty = tiers.map((t) =>
      t.tier === LongTerm ? { ...t, target: 0 } : t,
    );
    expect(
      foldEmptyTiers(empty, targets, "checking")[1]?.includes,
    ).toBeUndefined();
  });

  it("keeps every tier for a month closed before account targets", () => {
    expect(foldEmptyTiers(tiers, undefined, undefined)).toEqual(tiers);
  });
});

describe("tierCashAfterTrades", () => {
  const accountTargets = [
    target("checking", ShortTerm),
    target("savings", Reserve),
  ];
  const cashBalances = { longTerm: 0, reserve: 0, shortTerm: 2600 };

  it("adds a sale to the tier it settles in", () => {
    expect(
      tierCashAfterTrades(
        {
          accountTargets,
          cashBalances,
          recommendedInvestment: -1000,
          tradeSettlements: [{ accountId: "savings", amount: -1000 }],
        },
        Reserve,
      ),
    ).toBe(1000);
  });

  it("takes a buy and a recorded buy from the tier they settle in", () => {
    expect(
      tierCashAfterTrades(
        {
          accountTargets,
          cashBalances,
          recommendedInvestment: 300,
          recordedSettlements: [{ accountId: "checking", amount: 200 }],
          tradeSettlements: [{ accountId: "checking", amount: 300 }],
        },
        ShortTerm,
      ),
    ).toBe(2100);
  });

  it("settles a month closed before trade settlements through its trade account", () => {
    expect(
      tierCashAfterTrades(
        {
          accountTargets,
          cashBalances,
          recommendedInvestment: -400,
          tradeAccountId: "savings",
        },
        Reserve,
      ),
    ).toBe(400);
  });

  it("leaves a month closed before account targets at its balance", () => {
    expect(
      tierCashAfterTrades(
        {
          cashBalances,
          recommendedInvestment: -400,
          tradeAccountId: "savings",
        },
        ShortTerm,
      ),
    ).toBe(2600);
  });
});
