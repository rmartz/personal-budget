import type { LatestBalances } from "@/lib/accounts/latest-balances";
import { fetchApi } from "@/services/api-fetch";

/**
 * Each account's and each card's latest stored balances, from
 * `/api/account-balances`.
 */
export async function getAccountBalances(): Promise<LatestBalances> {
  const response = await fetchApi("/api/account-balances");
  if (!response.ok) {
    throw new Error(
      `Account balances request failed: ${String(response.status)}`,
    );
  }
  return (await response.json()) as LatestBalances;
}
