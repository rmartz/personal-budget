import {
  DEFAULT_GOALS_SORT,
  type GoalsSort,
  withGoalsSort,
} from "@/components/goals/goals-sort";

/** The Goals page's search parameter that filters it to one ledger (#869). */
export const GOALS_LEDGER_PARAM = "ledger";

/** The Goals page's search parameter that names the status it lists (#765). */
export const GOALS_STATUS_PARAM = "status";

/**
 * The goal statuses the Goals page lists, one tab each, in the order they
 * show. The first is the default, which the URL leaves out. A closed goal is
 * one that is finished, whether bought or abandoned. A new tab is one more
 * entry here.
 */
export const GOALS_STATUSES = ["open", "closed"] as const;
export type GoalsStatus = (typeof GOALS_STATUSES)[number];

export const DEFAULT_GOALS_STATUS: GoalsStatus = GOALS_STATUSES[0];

/** Whether a value names one of the statuses the Goals page lists. */
export function isGoalsStatus(value: unknown): value is GoalsStatus {
  return GOALS_STATUSES.some((status) => status === value);
}

/** The status a `?status=` value selects: the default when absent or unknown. */
export function parseGoalsStatus(value: string | null): GoalsStatus {
  return isGoalsStatus(value) ? value : DEFAULT_GOALS_STATUS;
}

/**
 * Search params with the Goals status set, keeping every other parameter.
 * The default status drops the parameter, so `/goals` stays the plain URL.
 */
export function withGoalsStatus(
  params: URLSearchParams,
  status: GoalsStatus,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (status === DEFAULT_GOALS_STATUS) {
    next.delete(GOALS_STATUS_PARAM);
  } else {
    next.set(GOALS_STATUS_PARAM, status);
  }
  return next;
}

/**
 * The Goals page, filtered to one ledger's goals when given its id, listing
 * goals of the given status (open goals when left out), sorted as `sort`
 * says (by priority when left out, #1067).
 */
export function goalsHref(
  ledgerId?: string,
  status: GoalsStatus = DEFAULT_GOALS_STATUS,
  sort: GoalsSort = DEFAULT_GOALS_SORT,
): string {
  const params = withGoalsSort(
    withGoalsStatus(
      new URLSearchParams(
        ledgerId === undefined ? {} : { [GOALS_LEDGER_PARAM]: ledgerId },
      ),
      status,
    ),
    sort,
  );
  const query = params.toString();
  return query === "" ? "/goals" : `/goals?${query}`;
}
