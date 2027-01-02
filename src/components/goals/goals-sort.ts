import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { groupRanks } from "@/lib/goal-reorder";
import { etaSortKey, type GoalEtas } from "@/lib/ledger-goal-etas";

/** The Goals page's search parameter that names how open goals are sorted. */
export const GOALS_SORT_PARAM = "sort";

/**
 * The orders the Goals page can list open goals in. The first is the
 * default, which the URL leaves out: by ledger, each ledger's goals in
 * priority order. `eta` lists the soonest to be funded first (#1067).
 */
export const GOALS_SORTS = ["priority", "eta"] as const;
export type GoalsSort = (typeof GOALS_SORTS)[number];

export const DEFAULT_GOALS_SORT: GoalsSort = GOALS_SORTS[0];

/** The order a `?sort=` value selects: the default when absent or unknown. */
export function parseGoalsSort(value: string | null): GoalsSort {
  return GOALS_SORTS.find((sort) => sort === value) ?? DEFAULT_GOALS_SORT;
}

/**
 * Search params with the Goals sort set, keeping every other parameter. The
 * default sort drops the parameter, so `/goals` stays the plain URL.
 */
export function withGoalsSort(
  params: URLSearchParams,
  sort: GoalsSort,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (sort === DEFAULT_GOALS_SORT) {
    next.delete(GOALS_SORT_PARAM);
  } else {
    next.set(GOALS_SORT_PARAM, sort);
  }
  return next;
}

export interface SortableGoal {
  id: string;
  ledgerId: string;
  name: string;
}

export interface SortGoalsInput<T extends SortableGoal> {
  /** Each open goal's expected funding date (`ledgerGoalEtas`). */
  etas: GoalEtas;
  goals: readonly T[];
  ledgerNames: Record<string, string>;
  /** Each goal's rank among its ledger's open goals. */
  ranks: ReadonlyMap<string, number>;
  sort: GoalsSort;
}

/**
 * Open goals in the order `sort` names. By priority: by ledger name, then
 * each ledger's goals by rank. By ETA: the soonest expected first, and a goal
 * with no ETA last, funded or with no date (`etaSortKey`); goals due the
 * same month, and those with no ETA, keep the priority order.
 */
export function sortGoals<T extends SortableGoal>({
  etas,
  goals,
  ledgerNames,
  ranks,
  sort,
}: SortGoalsInput<T>): T[] {
  const byPriority = (a: T, b: T) =>
    (ledgerNames[a.ledgerId] ?? a.ledgerId).localeCompare(
      ledgerNames[b.ledgerId] ?? b.ledgerId,
    ) ||
    // Two ledgers may share a name: keep each one's goals together.
    a.ledgerId.localeCompare(b.ledgerId) ||
    (ranks.get(a.id) ?? 0) - (ranks.get(b.id) ?? 0) ||
    a.name.localeCompare(b.name);
  const byEta = (a: T, b: T) => {
    const keyA = etaSortKey(etas.get(a.id));
    const keyB = etaSortKey(etas.get(b.id));
    // Both with no ETA: Infinity − Infinity is NaN.
    return keyA === keyB ? byPriority(a, b) : keyA < keyB ? -1 : 1;
  };
  return [...goals].sort(sort === "eta" ? byEta : byPriority);
}

/**
 * Each open goal's rank among its own ledger's open goals, as the ledger's
 * Budgets & Goals list numbers them (`groupRanks`), so both show one number.
 */
export function openGoalRanks(goals: FundedGoal[]): Map<string, number> {
  const open = goals.filter(isGoalOpen);
  return new Map(
    [...new Set(open.map((goal) => goal.ledgerId))].flatMap((ledgerId) => [
      ...groupRanks(open.filter((goal) => goal.ledgerId === ledgerId)),
    ]),
  );
}
