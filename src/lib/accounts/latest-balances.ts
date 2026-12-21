import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";

/** An account's most recent stored balance and the month it was entered for. */
export interface LatestBalance {
  amount: number;
  /** `YYYY-MM`. */
  month: string;
}

/**
 * Each account's balance from the latest month that has one. A month without
 * a balance for an account (left blank, or entered before the account
 * existed) doesn't hide an earlier one.
 */
export function latestAccountBalances(
  months: Pick<Reconciliation, "accountBalances" | "month">[],
): Record<string, LatestBalance> {
  const latest: Record<string, LatestBalance> = {};
  for (const { accountBalances, month } of months) {
    for (const [id, amount] of Object.entries(accountBalances)) {
      const held = latest[id];
      if (held === undefined || month > held.month) {
        latest[id] = { amount, month };
      }
    }
  }
  return latest;
}
