import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

import type { ReconciliationResult } from "./reconciliation-types";
import { toCents } from "./to-cents";

/**
 * Whether Long-term cash covers the recommended buy it settles: as it is, only
 * once the recommended transfers are made, or not even then.
 */
export type BuyFunding = "afterTransfers" | "covered" | "short";

export function buyFunding({
  cashBalances,
  recommendedInvestment,
  tierTransfers,
}: Pick<
  ReconciliationResult,
  "cashBalances" | "recommendedInvestment" | "tierTransfers"
>): BuyFunding {
  const missing = toCents(recommendedInvestment - cashBalances.longTerm);
  if (missing <= 0) return "covered";

  // Long-term gives nothing away while it holds less than the buy.
  const transferredIn = tierTransfers
    .filter(({ to }) => to === ReconciliationAccountTier.LongTerm)
    .reduce((sum, { amount }) => sum + amount, 0);
  return toCents(missing - transferredIn) <= 0 ? "afterTransfers" : "short";
}
