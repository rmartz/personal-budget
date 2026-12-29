"use client";

import { usePathname, useSearchParams } from "next/navigation";

import {
  GOALS_SORT_PARAM,
  type GoalsSort,
  parseGoalsSort,
  withGoalsSort,
} from "@/components/goals/goals-sort";

/**
 * How the Goals page sorts open goals, kept in `?sort=` so Back and reload
 * keep it (#1067). A missing or unknown value sorts by priority.
 */
export function useGoalsSort() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  return {
    sort: parseGoalsSort(searchParams.get(GOALS_SORT_PARAM)),
    /**
     * Swaps the sort in the URL in place, as the tabs do (`useGoalsStatus`):
     * no server round trip, and no history entry.
     */
    selectSort: (next: GoalsSort) => {
      const query = withGoalsSort(searchParams, next).toString();
      window.history.replaceState(
        null,
        "",
        query === "" ? pathname : `${pathname}?${query}`,
      );
    },
  };
}
