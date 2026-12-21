"use client";

import { usePathname, useSearchParams } from "next/navigation";

import {
  GOALS_TAB_PARAM,
  type GoalsTab,
  parseGoalsTab,
  withGoalsTab,
} from "@/components/goals/goals-href";

/**
 * The Goals page's selected tab, kept in `?tab=` so Back and reload keep it
 * (#765). A missing or unknown value is Open Goals.
 */
export function useGoalsTab() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  return {
    tab: parseGoalsTab(searchParams.get(GOALS_TAB_PARAM)),
    /**
     * Swaps the tab in the URL in place: no server round trip, and no history
     * entry, so Back leaves the page rather than stepping through tabs.
     */
    selectTab: (next: GoalsTab) => {
      const query = withGoalsTab(searchParams, next).toString();
      window.history.replaceState(
        null,
        "",
        query === "" ? pathname : `${pathname}?${query}`,
      );
    },
  };
}
