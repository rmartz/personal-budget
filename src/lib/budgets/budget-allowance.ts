import { type CalendarDay, calendarDayMonth } from "@/lib/calendar-day";
import {
  type BudgetLedgerSavingsGoal,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { type GoalBalances, goalRoomCents } from "@/lib/goal-ledger-recipients";
import { isGoalOpenOn } from "@/lib/goal-reflow";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What each budget has collected in the month it last collected, in cents
 * by budget id: the replay keeps one month per budget, since only the
 * current month's collection limits it.
 */
export type CollectedCents = Map<string, { cents: number; month: string }>;

/** What a budget has collected in the month `date` falls in, in cents. */
function collectedIn(
  collected: CollectedCents,
  goalId: string,
  date: CalendarDay,
): number {
  const entry = collected.get(goalId);
  return entry?.month === calendarDayMonth(date) ? entry.cents : 0;
}

/**
 * What each open budget collects of `cents` coming in on `date`, in cents by
 * budget id (#759). Budgets collect ahead of goals, in priority order, each
 * up to what is left of its monthly amount and to its room below its cap. A
 * budget below zero collects towards its cap too, so its collection repays
 * what it overspent. One saved without a monthly amount collects up to its
 * cap.
 */
export function budgetCollections(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  cents: number,
  balances: GoalBalances,
  collected: CollectedCents,
): Record<string, number> {
  const budgets = goals
    .filter(
      (goal) =>
        isBudget(goal) &&
        isGoalOpenOn(goal, date) &&
        (goal.createdAt === undefined || goal.createdAt <= date),
    )
    .map((goal) => ({ goal, priority: goalSettingsOn(goal, date).priority }))
    .sort(
      (a, b) => a.priority - b.priority || a.goal.id.localeCompare(b.goal.id),
    );
  const takes: Record<string, number> = {};
  let left = cents;
  for (const { goal } of budgets) {
    if (left <= 0) break;
    const monthLeft =
      goal.monthlyAmount === undefined
        ? Infinity
        : dollarsToWholeCents(goal.monthlyAmount) -
          collectedIn(collected, goal.id, date);
    const take = Math.max(
      0,
      Math.min(left, monthLeft, goalRoomCents(goal, date, [], balances)),
    );
    if (take > 0) {
      takes[goal.id] = take;
      left -= take;
    }
  }
  return takes;
}

/** Adds what budgets collected on `date` to their month's collection. */
export function recordCollections(
  collected: CollectedCents,
  date: CalendarDay,
  takes: Record<string, number>,
) {
  const month = calendarDayMonth(date);
  for (const [goalId, cents] of Object.entries(takes))
    collected.set(goalId, {
      cents: collectedIn(collected, goalId, date) + cents,
      month,
    });
}
