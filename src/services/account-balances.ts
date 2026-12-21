import type { LatestBalance } from "@/lib/accounts/latest-balances";
import { fetchApi } from "@/services/api-fetch";

/** Each account's latest stored balance, from `/api/account-balances`. */
export async function getAccountBalances(): Promise<
  Record<string, LatestBalance>
> {
  const response = await fetchApi("/api/account-balances");
  if (!response.ok) {
    throw new Error(
      `Account balances request failed: ${String(response.status)}`,
    );
  }
  const body = (await response.json()) as {
    balances: Record<string, LatestBalance>;
  };
  return body.balances;
}
