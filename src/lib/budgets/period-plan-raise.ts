/**
 * How a Budget's period plan (`period-plan.ts`) reads while a raise waits for
 * a deposit (#1376): what it holds follows the earlier amount until then.
 */
import {
  type BudgetMonthCollections,
  centsFor,
} from "@/lib/budgets/budget-months";
import {
  ownBalanceCents,
  type PeriodPlan,
  plannedLeftCents,
  type ReplayState,
  shortCents,
} from "@/lib/budgets/period-plan";
import type { CalendarDay } from "@/lib/dates";

/**
 * `plan`, and those it was raised from while its month still has money to
 * collect, the latest first.
 */
function raisedPlans(
  goalId: string,
  plan: PeriodPlan,
  forMonth: BudgetMonthCollections,
): PeriodPlan[] {
  return plan.raisedFrom === undefined ||
    shortCents(goalId, plan, forMonth) === 0
    ? [plan]
    : [plan, ...raisedPlans(goalId, plan.raisedFrom, forMonth)];
}

/**
 * The plan that what `goalId` holds has paid for: `plan`, or the one it was
 * raised from until the month collects the difference, with how much of the
 * difference it has collected, in cents. A raise takes nothing the earlier
 * amount would have given back (#1376).
 */
export function paidForPlan(
  goalId: string,
  plan: PeriodPlan,
  forMonth: BudgetMonthCollections,
): { collectedSince: number; plan: PeriodPlan } {
  const paidFor = raisedPlans(goalId, plan, forMonth).at(-1) ?? plan;
  return {
    collectedSince:
      paidFor === plan
        ? 0
        : Math.max(
            0,
            centsFor(forMonth, goalId, plan.month) - paidFor.collects,
          ),
    plan: paidFor,
  };
}

/**
 * What the periods through `date`'s have left (`plannedLeftCents`), leaving
 * out what a raise has still to collect: raising an amount adds nothing to
 * spend until a deposit brings it (#1376).
 */
export function leftCents(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): number {
  return Math.min(
    ...raisedPlans(goalId, plan, state.forMonth).map((raised) =>
      plannedLeftCents(goalId, raised, date, state),
    ),
  );
}

/**
 * What earlier periods left, below zero if they spent ahead: what is left
 * without the current period's own amount and spending.
 */
export function carriedCents(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): number {
  const spent = state.balances.spent.get(goalId) ?? 0;
  return Math.min(
    ...raisedPlans(goalId, plan, state.forMonth).map(
      (raised) =>
        plannedLeftCents(goalId, raised, date, state) -
        ownBalanceCents(raised, spent),
    ),
  );
}
