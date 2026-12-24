"use client";

import { useQuery } from "@tanstack/react-query";

import { getAccountBalances } from "@/services/account-balances";

/** The cache key of a user's latest account and card balances. */
export function accountBalancesQueryKey(uid: string) {
  return ["account-balances", uid] as const;
}

/**
 * Each account's and each card's latest stored balances. Loaded on request,
 * not live: it is refreshed when the Accounts page opens, when its window
 * regains focus, after adding an account, and after Record or Update balance.
 */
export function useAccountBalances(uid: string) {
  const { data, error } = useQuery({
    enabled: uid.length > 0,
    queryFn: getAccountBalances,
    queryKey: accountBalancesQueryKey(uid),
  });
  return {
    balances: data?.balances,
    cardBalances: data?.cardBalances,
    error: error ?? undefined,
  };
}
