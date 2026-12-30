/**
 * What happens to a Budget's money on the day its amount or how it
 * repeats changes (#1376), before anything else that day: which change
 * it is, and what it brings over from earlier periods. The changes themselves
 * are in `period-plan-amount.ts`, `period-plan-change.ts` and
 * `monthly-amount-change.ts`.
 */
import { centsFor } from "@/lib/budgets/budget-months";
import type { CadenceInForce } from "@/lib/budgets/cadence-allowance";
import {
  monthCarriedCents,
  releaseToMonthly,
} from "@/lib/budgets/monthly-amount-change";
import {
  type ChangingState,
  heldCents,
  ownBalanceCents,
  ownLeftCents,
  type PeriodPlan,
  type ReplayState,
} from "@/lib/budgets/period-plan";
import { withAmount } from "@/lib/budgets/period-plan-amount";
import {
  movedPlan,
  newPlan,
  repeatsAlike,
  restartedPlan,
} from "@/lib/budgets/period-plan-change";
import { carriedCents, leftCents } from "@/lib/budgets/period-plan-raise";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a Budget with periods left of its earlier periods' money, for one that
 * starts afresh: only what it really holds, or what it spent ahead.
 */
function carriedToRestart(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): number {
  const spent = state.balances.spent.get(goalId) ?? 0;
  const own = ownLeftCents(plan, spent);
  const carried =
    carriedCents(goalId, plan, date, state) +
    Math.min(0, ownBalanceCents(plan, spent));
  return Math.min(
    carried,
    Math.max(0, heldCents(goalId, plan.month, state) - own),
  );
}

/** `plan` with the settings in force on `date`, as they changed that day. */
export function changedPlan(
  goal: BudgetLedgerSavingsGoal,
  plan: PeriodPlan,
  inForce: CadenceInForce,
  date: CalendarDay,
  state: ChangingState,
): PeriodPlan {
  if (!repeatsAlike(plan, inForce))
    return restartedPlan(
      goal,
      inForce,
      carriedToRestart(goal.id, plan, date, state),
      leftCents(goal.id, plan, date, state),
      date,
      state,
    );
  // Its days move first, then its amount changes.
  const moved = sameCadence(plan.cadence, inForce.cadence)
    ? plan
    : movedPlan(goal.id, plan, inForce.cadence, date, state);
  return moved.periodCents === inForce.periodCents
    ? moved
    : withAmount(goal.id, moved, inForce.periodCents, date, state);
}

/**
 * Settles a Budget without periods on `date` whose amount went down that day,
 * or that had `plan`'s periods until then.
 */
export function settleMonthly(
  goal: BudgetLedgerSavingsGoal,
  plan: PeriodPlan | undefined,
  date: CalendarDay,
  spentCents: number,
  state: ChangingState,
) {
  const { monthlyAmount } = goalSettingsOn(goal, date);
  if (monthlyAmount === undefined) return;
  const monthlyCents = dollarsToWholeCents(monthlyAmount);
  const before = monthlyBefore(goal, date);
  if (plan !== undefined) {
    const carried = carriedToRestart(goal.id, plan, date, state);
    releaseToMonthly(
      goal.id,
      monthlyCents,
      {
        // The month's own amount already counts what was spent ahead in it.
        carriedCents:
          carried >= 0 ? carried : Math.min(0, carried + spentCents),
        spentCents,
      },
      date,
      state,
    );
  } else if (before !== undefined && monthlyCents < before)
    releaseToMonthly(
      goal.id,
      monthlyCents,
      {
        carriedCents: monthCarriedCents(goal.id, date, spentCents, state),
        spentCents,
      },
      date,
      state,
    );
}

/** A Budget's monthly amount until it changed on `date`, in cents. */
function monthlyBefore(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): number | undefined {
  // One changed on the day it was created always had its new settings.
  const amount =
    goal.createdAt === date
      ? undefined
      : goal.priorSettings?.[date]?.monthlyAmount;
  return amount === undefined ? undefined : dollarsToWholeCents(amount);
}

/** The plan of a Budget with periods on `date` that had none until then. */
export function firstPlan(
  goal: BudgetLedgerSavingsGoal,
  inForce: CadenceInForce,
  date: CalendarDay,
  spentCents: number,
  state: ChangingState,
): PeriodPlan {
  return monthlyBefore(goal, date) === undefined
    ? newPlan(goal, inForce, date, state)
    : restartedPlan(
        goal,
        inForce,
        monthCarriedCents(goal.id, date, spentCents, state) +
          Math.min(
            0,
            centsFor(state.forMonth, goal.id, calendarDayMonth(date)) -
              spentCents,
          ),
        undefined,
        date,
        state,
      );
}
