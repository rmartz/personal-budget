import type { QueryClient } from "@tanstack/react-query";

/**
 * Settles once every Ledger figure on screen has been read since it was
 * invalidated. A failed refetch keeps the last figures, so it doesn't count.
 * Figures whose reading is paused (`useLedgersInMonth`) are still waited for.
 */
export function ledgerFiguresRead(
  queryClient: QueryClient,
  uid: string,
): Promise<void> {
  const cache = queryClient.getQueryCache();
  const areRead = () =>
    cache
      .findAll({ queryKey: ["ledger-figures", uid] })
      .filter((query) => query.getObserversCount() > 0)
      .every(({ state }) => !state.isInvalidated);
  if (areRead()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = cache.subscribe(() => {
      if (!areRead()) return;
      unsubscribe();
      resolve();
    });
  });
}
