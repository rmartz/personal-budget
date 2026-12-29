import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { plannedTierTargets } from "@/lib/reconciliation/planned-tier-targets";
import {
  checking,
  moneyMarket,
  rent,
  resultOf,
  savings,
} from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

const tierOf = {
  [checking.id]: ReconciliationAccountTier.ShortTerm,
  [moneyMarket.id]: ReconciliationAccountTier.LongTerm,
  [savings.id]: ReconciliationAccountTier.Reserve,
};

// Each tier's net change from a list of transfers, in whole cents.
function netByTier(
  transfers: { amount: number; from: string; to: string }[],
): Record<string, number> {
  const net: Record<string, number> = {};
  for (const { amount, from, to } of transfers) {
    net[from] = (net[from] ?? 0) - Math.round(amount * 100);
    net[to] = (net[to] ?? 0) + Math.round(amount * 100);
  }
  return net;
}

function accountNetByTier(result: ReconciliationResult) {
  return netByTier(
    (result.accountTransfers ?? []).map((t) => ({
      amount: t.amount,
      from: tierOf[t.fromAccountId] ?? t.fromAccountId,
      to: tierOf[t.toAccountId] ?? t.toAccountId,
    })),
  );
}

describe("calculateReconciliation per account", () => {
  it("gives each lone account its tier's planned target", () => {
    const result = resultOf();
    const planned = plannedTierTargets(result);
    expect(result.accountTargets?.map((t) => t.target)).toEqual([
      planned.shortTerm,
      planned.reserve,
      planned.longTerm,
    ]);
  });

  it("moves each lone account as much as its tier's transfers", () => {
    const result = resultOf();
    expect(accountNetByTier(result)).toEqual(netByTier(result.tierTransfers));
  });

  it("moves each lone account as much as its tier's transfers in a gap month", () => {
    const result = resultOf({
      accountBalances: { checking: 0, mm: 0, savings: 3000 },
    });
    expect(accountNetByTier(result)).toEqual(netByTier(result.tierTransfers));
  });

  it("balances two Everyday accounts that the tier total hides", () => {
    const second = { ...checking, id: "second", name: "Second checking" };
    const result = resultOf({
      // Checking needs its $1,000 float plus rent; Second checking only its
      // float. Together they hold exactly the tier's target.
      accountBalances: {
        checking: 1100,
        mm: 5000,
        savings: 2000,
        second: 2500,
      },
      accounts: [checking, second, savings, moneyMarket],
      billPayments: [{ ...rent, payingAccountId: checking.id }],
      cashEnteredOn: { checking: "2026-12-01", second: "2026-12-01" },
    });
    expect(result.tierTransfers).toEqual([]);
    // Checking has Everyday's highest target, so it is the primary account.
    expect(result.accountTransfers).toEqual([
      { amount: 1500, fromAccountId: "second", toAccountId: "checking" },
    ]);
  });

  it("marks the primary account as worked out", () => {
    const result = resultOf();
    expect(result).toMatchObject({
      primaryAccountId: checking.id,
      primaryInferred: true,
    });
  });
});
