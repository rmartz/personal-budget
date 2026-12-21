"use client";

import { usePathname, useSearchParams } from "next/navigation";

import {
  GOALS_STATUS_PARAM,
  type GoalsStatus,
  parseGoalsStatus,
  withGoalsStatus,
} from "@/components/goals/goals-href";

/**
 * The goal status the Goals page lists, one tab each, kept in `?status=` so
 * Back and reload keep it (#765). A missing or unknown value is open goals.
 */
export function useGoalsStatus() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  return {
    status: parseGoalsStatus(searchParams.get(GOALS_STATUS_PARAM)),
    /**
     * Swaps the status in the URL in place: no server round trip, and no
     * history entry, so Back leaves the page rather than stepping through tabs.
     */
    selectStatus: (next: GoalsStatus) => {
      const query = withGoalsStatus(searchParams, next).toString();
      window.history.replaceState(
        null,
        "",
        query === "" ? pathname : `${pathname}?${query}`,
      );
    },
  };
}
