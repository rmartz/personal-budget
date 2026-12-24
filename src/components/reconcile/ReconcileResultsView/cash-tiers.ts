import type { CashTier } from "@/components/reconcile/ReconcileCashTiersView";
import type { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { TIER_KEYS } from "@/lib/reconciliation/account-slots";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";
import { TIERS_ABOVE } from "@/lib/reconciliation/account-targets";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { dollarsToWholeCents, toCents } from "@/lib/reconciliation/to-cents";

/**
 * The cash tiers as the table shows them: a tier with no accounts is folded
 * into the tier that keeps its target (#1213), the nearest tier above with
 * accounts, else the primary account's, so no row shows a target nothing can
 * meet and each tier's accounts add up to it. The tier names the ones it
 * includes. A month closed before account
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
  // As `calculateAccountTargets` places it.
  const keeperOf = (tier: ReconciliationAccountTier) =>
    TIERS_ABOVE[tier].find((t) => withAccounts.has(t)) ?? primaryTier;
  const kept = tiers.filter(
    (t) => withAccounts.has(t.tier) || keeperOf(t.tier) === undefined,
  );
  return kept.map((tier) => {
    const folded = tiers.filter(
      (t) => !withAccounts.has(t.tier) && keeperOf(t.tier) === tier.tier,
    );
    const summed = folded.reduce(
      (sum, t) => ({
        ...sum,
        current: sum.current + t.current,
        target: sum.target + t.target,
      }),
      tier,
    );
    // Only a target there is to keep is worth naming; a keeper takes at most
    // the two tiers below Everyday.
    const [first, second] = folded
      .filter((t) => toCents(t.target) !== 0)
      .map((t) => t.label);
    return first === undefined
      ? summed
      : {
          ...summed,
          includes: second === undefined ? [first] : [first, second],
        };
  });
}

type TradedCash = Pick<
  ReconciliationResult,
  | "accountTargets"
  | "cashBalances"
  | "recommendedInvestment"
  | "recordedSettlements"
  | "tradeAccountId"
  | "tradeSettlements"
>;

/**
 * A tier's cash once the month's trade and the trades recorded since its
 * balances were entered have settled: what the lowered
 * targets add up to (#1213), in dollars rounded to the cent. A buy (+) takes cash from the account it
 * settles through and a sale (−) adds to it. A month closed before its trade
 * named accounts settles the whole trade through `tradeAccountId`.
 */
export function tierCashAfterTrades(
  result: TradedCash,
  tier: ReconciliationAccountTier,
): number {
  const tierOf = (accountId: string) =>
    result.accountTargets?.find((t) => t.accountId === accountId)?.tier;
  const trade =
    result.tradeSettlements ??
    (result.tradeAccountId === undefined
      ? []
      : [
          {
            accountId: result.tradeAccountId,
            amount: result.recommendedInvestment,
          },
        ]);
  const settled = [...trade, ...(result.recordedSettlements ?? [])]
    .filter((s) => tierOf(s.accountId) === tier)
    .reduce((sum, s) => sum + dollarsToWholeCents(s.amount), 0);
  return toCents(result.cashBalances[TIER_KEYS[tier]] - settled / 100);
}
