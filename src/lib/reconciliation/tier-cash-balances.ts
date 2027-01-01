import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type { TierCurrentBalances } from "@/lib/reconciliation/tier-transfers";

/** The cash entered in each tier's accounts. */
export function tierCashBalances(
  accounts: ReconciliationAccount[],
  accountBalances: Record<string, number | undefined>,
): TierCurrentBalances {
  const sumOf = (tier: ReconciliationAccountTier) =>
    accounts
      .filter((a) => a.tier === tier)
      .reduce((sum, a) => sum + (accountBalances[a.id] ?? 0), 0);
  return {
    longTerm: sumOf(ReconciliationAccountTier.LongTerm),
    reserve: sumOf(ReconciliationAccountTier.Reserve),
    shortTerm: sumOf(ReconciliationAccountTier.ShortTerm),
  };
}
