/** The Goals page's search parameter that filters it to one ledger (#869). */
export const GOALS_LEDGER_PARAM = "ledger";

/** The Goals page's search parameter that names its selected tab (#765). */
export const GOALS_TAB_PARAM = "tab";

/**
 * The Goals page's tabs, in the order they show. The first is the default,
 * which the URL leaves out. A new tab is one more entry here.
 */
export const GOALS_TABS = ["open", "completed"] as const;
export type GoalsTab = (typeof GOALS_TABS)[number];

export const DEFAULT_GOALS_TAB: GoalsTab = GOALS_TABS[0];

/** Whether a value names one of the Goals page's tabs. */
export function isGoalsTab(value: unknown): value is GoalsTab {
  return GOALS_TABS.some((tab) => tab === value);
}

/** The tab a `?tab=` value selects: the default when absent or unknown. */
export function parseGoalsTab(value: string | null): GoalsTab {
  return isGoalsTab(value) ? value : DEFAULT_GOALS_TAB;
}

/**
 * Search params with the Goals tab set, keeping every other parameter.
 * The default tab drops the parameter, so `/goals` stays the plain URL.
 */
export function withGoalsTab(
  params: URLSearchParams,
  tab: GoalsTab,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (tab === DEFAULT_GOALS_TAB) {
    next.delete(GOALS_TAB_PARAM);
  } else {
    next.set(GOALS_TAB_PARAM, tab);
  }
  return next;
}

/**
 * The Goals page, filtered to one ledger's goals when given its id, on the
 * given tab (Open Goals when left out).
 */
export function goalsHref(
  ledgerId?: string,
  tab: GoalsTab = DEFAULT_GOALS_TAB,
): string {
  const params = withGoalsTab(
    new URLSearchParams(
      ledgerId === undefined ? {} : { [GOALS_LEDGER_PARAM]: ledgerId },
    ),
    tab,
  );
  const query = params.toString();
  return query === "" ? "/goals" : `/goals?${query}`;
}
