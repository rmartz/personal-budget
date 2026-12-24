import { ACCOUNT_TIER_ORDER } from "@/lib/accounts/account-order";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/** How many accounts there are of each type that has any. */
export function accountTypeCounts(
  accounts: Pick<ReconciliationAccount, "tier">[],
) {
  return ACCOUNT_TIER_ORDER.map((tier) => ({
    count: accounts.filter((account) => account.tier === tier).length,
    tier,
  })).filter(({ count }) => count > 0);
}
