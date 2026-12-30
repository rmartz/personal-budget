/**
 * What a Budget with a cadence (#1307) shows for its current period, from its
 * plan (`period-plan.ts`) once the ledger replay is done.
 */
import {
  heldCents,
  ownLeftCents,
  type PeriodPlan,
  type PeriodPlans,
  plannedLeftCents,
  type ReplayState,
} from "@/lib/budgets/period-plan";
import { leftCents, paidForPlan } from "@/lib/budgets/period-plan-raise";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetPeriodFigures } from "@/lib/firebase/schema/savings-goals";
import { periodContaining } from "@/lib/schedule";

/** How much of `availableCents` earlier periods left. */
function carriedOverCents(
  goalId: string,
  plan: PeriodPlan,
  availableCents: number,
  date: CalendarDay,
  state: ReplayState,
): number {
  const spent = state.balances.spent.get(goalId) ?? 0;
  const own = ownLeftCents(plan, spent);
  const planned = plannedLeftCents(goalId, plan, date, state) - own;
  // Until a raise is collected, the current period has only its earlier
  // amount and what a deposit has brought of the raise.
  const { collectedSince, plan: paidFor } = paidForPlan(
    goalId,
    plan,
    state.forMonth,
  );
  const ownNow = ownLeftCents(paidFor, spent) + collectedSince;
  return Math.max(0, Math.min(planned, availableCents - ownNow));
}

/**
 * What each Budget with a plan has left in its period on `date`, in dollars
 * by its id. Never more than it holds, so a month whose deposits fell short
 * shows what there really is.
 */
export function periodFigures(
  plans: PeriodPlans,
  date: CalendarDay,
  state: ReplayState,
): Record<string, BudgetPeriodFigures> {
  return Object.fromEntries(
    [...plans].flatMap(([goalId, plan]) => {
      const period = periodContaining(plan.cadence, date);
      if (period === undefined) return [];
      const available = Math.min(
        leftCents(goalId, plan, date, state),
        heldCents(goalId, plan.month, state),
      );
      return [
        [
          goalId,
          {
            availableAmount: available / 100,
            carriedOverAmount:
              carriedOverCents(goalId, plan, available, date, state) / 100,
            end: period.end,
            nextMonthTarget: plan.ahead / 100,
            start: period.start,
          },
        ],
      ];
    }),
  );
}
