"use client";

import { usePathname, useSearchParams } from "next/navigation";

import {
  isLedgerTab,
  LEDGER_TAB_PARAM,
  type LedgerTab,
} from "@/components/ledger-detail/ledger-tab";

/**
 * The Ledger page's tab, kept in `?tab=` so Back and reload keep it. It is
 * undefined until one is chosen: the page then picks (`defaultLedgerTab`).
 */
export function useLedgerTab() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const value = searchParams.get(LEDGER_TAB_PARAM);
  return {
    /**
     * Swaps the tab in the URL in place, as the Goals page does
     * (`useGoalsStatus`): no server round trip, and no history entry. It does
     * nothing once the user has left the page, as they may while a save it
     * follows is still running.
     */
    selectTab: (next: LedgerTab) => {
      if (window.location.pathname !== pathname) return;
      const query = new URLSearchParams(searchParams);
      query.set(LEDGER_TAB_PARAM, next);
      window.history.replaceState(null, "", `${pathname}?${query.toString()}`);
    },
    tab: isLedgerTab(value) ? value : undefined,
  };
}
