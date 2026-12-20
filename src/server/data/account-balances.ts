import {
  latestAccountBalances,
  type LatestBalance,
} from "@/lib/accounts/latest-balances";
import { listReconciliations } from "@/server/data/reconciliations";

// Bounds that hold every `YYYY-MM` key.
const FIRST_MONTH = "0000-01";
const LAST_MONTH = "9999-12";

/**
 * Each account's latest stored balance, from every month the user has
 * entered, ended months included. A month that can't be read is skipped and
 * reported, as on every other read of the months.
 */
export async function readLatestAccountBalances(
  uid: string,
): Promise<Record<string, LatestBalance>> {
  return latestAccountBalances(
    await listReconciliations(uid, FIRST_MONTH, LAST_MONTH),
  );
}
