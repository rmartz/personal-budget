"use client";

import { type QueryClient, useQuery } from "@tanstack/react-query";

import { keepAcrossDays } from "@/hooks/keep-across-days";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import type { Ledger } from "@/lib/types";
import { getLedgers } from "@/services/ledgers";

/**
 * The cache key prefix of a user's ledgers list, balances included. Each
 * cached list also names the day its balances are cut at (`postedThrough`,
 * #1157), so match this as a prefix.
 */
export function ledgersQueryKey(uid: string) {
  return ["ledgers", uid] as const;
}

/**
 * Refetch a user's ledgers. A change to any ledger's transactions changes its
 * balance in the list, so every transaction write calls this once it lands.
 * Callers don't wait for it: a page that shows the list refetches it at once,
 * any other page leaves it stale until such a page opens, and a slow or
 * failing `/api/ledgers` (with its retries) must not hold up the write.
 */
export function invalidateLedgers(
  queryClient: QueryClient,
  uid: string,
): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: ledgersQueryKey(uid) });
}

/**
 * How eagerly one caller keeps the shared list fresh; defaults otherwise.
 * Only options react-query judges per caller belong here: one like `retry`
 * would also change fetches that other callers start.
 */
interface LedgersObserverOptions {
  refetchOnWindowFocus?: boolean;
  staleTime?: number;
}

/**
 * The user's ledgers, their balances counting the transactions dated by the
 * browser's today (`usePostedThroughDay`): a scheduled one counts from its
 * date (#1157).
 */
export function useLedgers(uid: string, options: LedgersObserverOptions = {}) {
  const postedThrough = usePostedThroughDay();
  const queryKey = [...ledgersQueryKey(uid), postedThrough];
  const { data, isPending, error, failureCount } = useQuery({
    ...options,
    queryKey,
    placeholderData: keepAcrossDays<Ledger[]>(queryKey),
    queryFn: () => getLedgers(postedThrough),
    enabled: uid.length > 0,
  });

  const ledgers: Ledger[] = data ?? [];

  // Not react-query's own `isLoading`, which is false while a first load waits
  // for the network and would make "not loaded" look like "no ledgers".
  return {
    ledgers,
    isLoading: uid.length > 0 && isPending,
    error,
    // True from the first failed attempt, while react-query still retries.
    hasFailed: failureCount > 0,
  };
}
