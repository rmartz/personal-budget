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
  type WaitingRaise,
} from "@/lib/budgets/period-plan";
import { type CalendarDay, shiftIsoMonth } from "@/lib/dates";

/**
 * The plan before `plan`'s raise while no deposit has paid any of the raise.
 * Until one does the Budget follows that plan in everything, so a raise by
 * itself changes nothing.
 */
export function unpaidRaise(
  goalId: string,
  { month, raise }: PeriodPlan,
  forMonth: BudgetMonthCollections,
): PeriodPlan | undefined {
  return raise?.unpaidAt !== undefined &&
    centsFor(forMonth, goalId, month) <= raise.unpaidAt
    ? raise.from
    : undefined;
}

/** The plans whose least is what `plan`'s Budget has left to spend. */
function plansInForce(
  goalId: string,
  plan: PeriodPlan,
  forMonth: BudgetMonthCollections,
): PeriodPlan[] {
  const unpaid = unpaidRaise(goalId, plan, forMonth);
  if (unpaid !== undefined) return plansInForce(goalId, unpaid, forMonth);
  return plan.raise === undefined || shortCents(goalId, plan, forMonth) === 0
    ? [plan]
    : [plan, ...plansInForce(goalId, plan.raise.from, forMonth)];
}

/**
 * What a raise of `before` waits on. An earlier raise nothing has paid for yet
 * is passed over, so raising twice does what raising once would.
 */
export function raiseOf(
  goalId: string,
  before: PeriodPlan,
  forMonth: BudgetMonthCollections,
): WaitingRaise {
  const { month, raise } = before;
  const unpaid = unpaidRaise(goalId, before, forMonth);
  return {
    aheadAt:
      raise === undefined || unpaid === undefined
        ? centsFor(forMonth, goalId, shiftIsoMonth(month, 1))
        : raise.aheadAt,
    from: unpaid ?? before,
    unpaidAt: centsFor(forMonth, goalId, month),
  };
}

/**
 * The raise a Budget lowered to `periodCents` still waits for: only one from
 * less than that, or it would follow a plan above its own.
 */
export function raiseStillWaiting(
  { raise }: PeriodPlan,
  periodCents: number,
): WaitingRaise | undefined {
  return raise === undefined || raise.from.periodCents < periodCents
    ? raise
    : raiseStillWaiting(raise.from, periodCents);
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
  const inForce = plansInForce(goalId, plan, forMonth);
  const paidFor = inForce.at(-1) ?? plan;
  return {
    collectedSince:
      inForce.length === 1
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
    ...plansInForce(goalId, plan, state.forMonth).map((inForce) =>
      plannedLeftCents(goalId, inForce, date, state),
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
    ...plansInForce(goalId, plan, state.forMonth).map(
      (inForce) =>
        plannedLeftCents(goalId, inForce, date, state) -
        ownBalanceCents(inForce, spent),
    ),
  );
}
