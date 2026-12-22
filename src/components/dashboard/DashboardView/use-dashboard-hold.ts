import { useEffect, useState } from "react";

/** How long the dashboard holds its cards for the slowest area. */
export const DASHBOARD_WAIT_MS = 2000;

/**
 * Whether the dashboard still holds its cards back, so they appear together
 * (#1102). It holds while any area loads, but for at most
 * `DASHBOARD_WAIT_MS`: a request that is retrying, or a live subscription
 * that never answers while the database is unreachable, then shows its own
 * card's skeleton rather than hold every card. Once the cards have shown,
 * nothing holds them again; an area that loads anew (a new month, say)
 * shows its own skeleton.
 */
export function useDashboardHold(isLoading: boolean): boolean {
  const [shown, setShown] = useState(!isLoading);
  if (!isLoading && !shown) setShown(true);

  useEffect(() => {
    if (shown) return;
    const timer = setTimeout(() => {
      setShown(true);
    }, DASHBOARD_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [shown]);

  return !shown;
}
