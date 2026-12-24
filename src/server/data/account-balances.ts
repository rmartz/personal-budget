import {
  latestAccountBalances,
  type LatestBalances,
  latestCardBalances,
} from "@/lib/accounts/latest-balances";
import { listReconciliations } from "@/server/data/reconciliations";

// Bounds that hold every `YYYY-MM` key.
const FIRST_MONTH = "0000-01";
const LAST_MONTH = "9999-12";

/**
 * Each account's and each card's latest stored balances, from every month the
 * user has entered, ended months included. A month that can't be read is
 * skipped and reported, as on every other read of the months.
 */
export async function readLatestBalances(uid: string): Promise<LatestBalances> {
  const months = await listReconciliations(uid, FIRST_MONTH, LAST_MONTH);
  return {
    balances: latestAccountBalances(months),
    cardBalances: latestCardBalances(months),
  };
}
