"use client";

import { useQuery } from "@tanstack/react-query";

import { getAccountBalances } from "@/services/account-balances";

/** The cache key of a user's latest account balances. */
export function accountBalancesQueryKey(uid: string) {
  return ["account-balances", uid] as const;
}

/**
 * Each account's latest stored balance. Loaded on request, not live: it is
 * refreshed when the Accounts page opens, when its window regains focus, and
 * after adding an account.
 */
export function useAccountBalances(uid: string) {
  const { data, error } = useQuery({
    enabled: uid.length > 0,
    queryFn: getAccountBalances,
    queryKey: accountBalancesQueryKey(uid),
  });
  return { balances: data, error: error ?? undefined };
}
