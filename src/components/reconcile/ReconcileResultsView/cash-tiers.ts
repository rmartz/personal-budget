import type { CashTier } from "@/components/reconcile/ReconcileCashTiersView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";

// From the top tier down: a tier with no accounts keeps its target in the
// nearest tier above it that has some (`calculateAccountTargets`).
const TIER_ORDER = [
  ReconciliationAccountTier.ShortTerm,
  ReconciliationAccountTier.Reserve,
  ReconciliationAccountTier.LongTerm,
];

/**
 * The cash tiers as the table shows them: a tier with no accounts is folded
 * into the tier that keeps its target (#1213), the nearest tier above with
 * accounts, else the primary account's, so no row shows a target nothing can
 * meet and each tier's accounts add up to it. A month closed before account
 * targets were stored, or with no tier to fold into, keeps every tier.
 */
export function foldEmptyTiers(
  tiers: CashTier[],
  accountTargets: AccountTarget[] | undefined,
  primaryAccountId: string | undefined,
): CashTier[] {
  if (accountTargets === undefined) return tiers;
  const withAccounts = new Set(accountTargets.map((t) => t.tier));
  const primaryTier = accountTargets.find(
    (t) => t.accountId === primaryAccountId,
  )?.tier;
  const keeperOf = (tier: ReconciliationAccountTier) =>
    TIER_ORDER.slice(0, TIER_ORDER.indexOf(tier))
      .toReversed()
      .find((t) => withAccounts.has(t)) ?? primaryTier;
  const kept = tiers.filter(
    (t) => withAccounts.has(t.tier) || keeperOf(t.tier) === undefined,
  );
  return kept.map((tier) => {
    const folded = tiers.filter(
      (t) => !withAccounts.has(t.tier) && keeperOf(t.tier) === tier.tier,
    );
    return folded.reduce(
      (sum, t) => ({
        ...sum,
        current: sum.current + t.current,
        target: sum.target + t.target,
      }),
      tier,
    );
  });
}
