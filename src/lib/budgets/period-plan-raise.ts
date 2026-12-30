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

/** `plan`, and the one it was raised from while its month is still short. */
function raisedPlans(
  goalId: string,
  plan: PeriodPlan,
  forMonth: BudgetMonthCollections,
): PeriodPlan[] {
  return plan.raisedFrom === undefined ||
    shortCents(goalId, plan, forMonth) === 0
    ? [plan]
    : [plan, plan.raisedFrom];
}

/**
 * The plan a raise of `before` on `date` waits on: `before`, or the one an
 * earlier raise still waits on, so a plan never waits on more than one. What
 * that one would let it spend beyond what is left now stays kept back.
 */
export function waitingOn(
  goalId: string,
  before: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const waited = raisedPlans(goalId, before, state.forMonth).at(-1) ?? before;
  const beyond =
    plannedLeftCents(goalId, waited, date, state) -
    leftCents(goalId, before, date, state);
  return {
    ...waited,
    raisedFrom: undefined,
    surplus: waited.surplus + Math.max(0, beyond),
  };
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
