import { calculateCashGap } from "./cash-gap";
import type { ReconciliationResult } from "./reconciliation-types";
import { calculateTierTransfers } from "./tier-transfers";

/**
 * Completes a result saved before the cash gap was stored. Those results showed
 * a shortfall as a negative long-term target and could move money that wasn't
 * there, so a short month gets the gap, target and transfers it would get now.
 * A month with enough cash keeps its saved figures.
 */
export function withCashGap(
  saved: Omit<ReconciliationResult, "cashGap">,
): ReconciliationResult {
  const { cashBalances, ledgerCash, recommendedInvestment, tierTargets } =
    saved;
  const cashGap = calculateCashGap({
    availableCash:
      tierTargets.shortTerm + tierTargets.reserve + tierTargets.longTerm,
    ledgerCash,
    reserveTarget: tierTargets.reserve,
    shortTermTarget: tierTargets.shortTerm,
  });
  if (cashGap === 0) return { ...saved, cashGap };

  const targets = { ...tierTargets, longTerm: Math.max(0, ledgerCash) };
  return {
    ...saved,
    cashGap,
    tierTargets: targets,
    tierTransfers: calculateTierTransfers({
      currentBalances: cashBalances,
      recommendedInvestment,
      targets,
    }),
    unallocatedCash: 0,
  };
}
