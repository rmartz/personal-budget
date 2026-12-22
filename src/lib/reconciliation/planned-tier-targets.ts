import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import type { TierTargets } from "@/lib/reconciliation/tier-transfers";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * The tier targets to plan around: in a gap month, each
 * target lowered by the cash gap, taken from Long-term first, then Savings
 * (reserve), then Everyday (short-term), each lowered no further than $0 (a
 * stored target already below $0 is left as it is). They then add up to
 * the cash in the accounts after the trade, unless that cash is itself below
 * $0. With no gap they are the stored targets.
 *
 * The Cash tiers table shows these, and the tier transfers are planned on
 * them. The stored `tierTargets` stay full: the cash rows and the trade use
 * them, and a closed month keeps them.
 */
export function plannedTierTargets({
  cashGap,
  tierTargets,
}: Pick<ReconciliationResult, "cashGap" | "tierTargets">): TierTargets {
  // Whole cents, so the targets add up exactly.
  let gap = dollarsToWholeCents(cashGap);
  const take = (target: number): number => {
    const cents = dollarsToWholeCents(target);
    const taken = Math.min(gap, Math.max(0, cents));
    gap -= taken;
    return (cents - taken) / 100;
  };
  const longTerm = take(tierTargets.longTerm);
  const reserve = take(tierTargets.reserve);
  const shortTerm = take(tierTargets.shortTerm);
  return { longTerm, reserve, shortTerm };
}
