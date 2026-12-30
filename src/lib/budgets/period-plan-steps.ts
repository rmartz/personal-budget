/**
 * How the ledger replay carries each Budget's period plan (`period-plan.ts`)
 * from day to day, into the next month and period. `period-plan-change.ts`
 * carries it through a change of its amount or how it repeats.
 */
import {
  changedPlan,
  firstPlan,
  settleMonthly,
} from "@/lib/budgets/budget-change";
import { centsFor } from "@/lib/budgets/budget-months";
import { cadenceOn } from "@/lib/budgets/cadence-allowance";
import {
  aheadCents,
  type ChangingState,
  heldCents,
  type PeriodPlan,
  type PeriodPlans,
  plannedLeftCents,
  type ReplayState,
  shortCents,
  type WaitingRaise,
} from "@/lib/budgets/period-plan";
import { withExcessCounted } from "@/lib/budgets/period-plan-cap";
import { leftCents, unpaidRaise } from "@/lib/budgets/period-plan-raise";
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayMonth,
  calendarDayNumber,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { sameCadence } from "@/lib/goal-settings";
import {
  allowanceCents,
  periodContaining,
  periodCountIn,
} from "@/lib/schedule";

/**
 * `plan`'s raise in the month after it, if it still waits for money. What
 * that month collected ahead since the raise, past the earlier plan's need,
 * has paid for it.
 */
function nextMonthRaise(
  goalId: string,
  plan: PeriodPlan,
  state: ReplayState,
): WaitingRaise | undefined {
  const { forMonth } = state;
  const { month, raise } = plan;
  const isUnpaid = unpaidRaise(goalId, plan, forMonth) !== undefined;
  if (
    raise === undefined ||
    (!isUnpaid && shortCents(goalId, plan, forMonth) === 0)
  )
    return undefined;
  const collected = centsFor(forMonth, goalId, shiftIsoMonth(month, 1));
  const unpaidAt = isUnpaid
    ? Math.min(collected, Math.max(raise.from.ahead, raise.aheadAt))
    : undefined;
  return {
    aheadAt: 0,
    from: nextMonthPlan(goalId, raise.from, state, unpaidAt ?? collected),
    unpaidAt,
  };
}

/**
 * The plan for the month after `plan`'s, begun on its 1st. What the last
 * period left or overspent stays the user's: the month collects as if that
 * period had spent exactly its amount, so spending never changes what a
 * Budget collects. What it never collected isn't owed to its periods.
 * `collected` is how much of what the new month already collected is the
 * plan's own: anything past it paid for a raise of the plan.
 */
function nextMonthPlan(
  goalId: string,
  plan: PeriodPlan,
  state: ReplayState,
  collected: number,
): PeriodPlan {
  const held = heldCents(goalId, plan.month, state);
  const lastDay = lastCalendarDayOfIsoMonth(plan.month);
  const left = Math.min(held, leftCents(goalId, plan, lastDay, state));
  const uncollected = plannedLeftCents(goalId, plan, lastDay, state) - left;
  const spentInPeriod =
    (state.balances.spent.get(goalId) ?? 0) - plan.spentBefore;
  const kept = held - left;
  const freed = Math.min(plan.surplus, kept);
  const buffer = kept - freed;
  const { cadence, periodCents } = plan;
  const month = shiftIsoMonth(plan.month, 1);
  const allowance = allowanceCents(cadence, periodCents, buffer, month);
  const bufferEnd =
    buffer + allowance - periodCountIn(cadence, month) * periodCents;
  // It may have collected more ahead, before its amount or days changed.
  const collects = Math.max(allowance - freed, collected);
  // What the month doesn't need of either waits for the one after.
  const surplus = Math.max(0, freed + collects - allowance);
  return {
    ...plan,
    raise: nextMonthRaise(goalId, plan, state),
    ahead: aheadCents({ bufferEnd, cadence, month, periodCents, surplus }),
    bufferEnd,
    collects,
    month,
    ownCents: Math.max(
      Math.min(plan.ownCents, spentInPeriod),
      plan.ownCents - uncollected,
    ),
    surplus,
  };
}

/** The longest a period runs, so its spending is always in `spentByDay`. */
const LONGEST_PERIOD_DAYS = 31;

/** `plan`, noting what its Budget had spent when `date` began. */
function withSpendingNoted(
  plan: PeriodPlan,
  date: CalendarDay,
  spentCents: number,
): PeriodPlan {
  const oldest = calendarDayFromNumber(
    calendarDayNumber(date) - LONGEST_PERIOD_DAYS,
  );
  return {
    ...plan,
    spentByDay: [
      ...plan.spentByDay.filter((day) => day.date >= oldest && day.date < date),
      { date, spentCents },
    ],
  };
}

/** `plan` with the period of `date` started, if a new one has. */
function withPeriodStarted(
  plan: PeriodPlan,
  date: CalendarDay,
  spentCents: number,
): PeriodPlan {
  const start = periodContaining(plan.cadence, date)?.start;
  return start === plan.periodStart
    ? plan
    : {
        ...plan,
        ownCents: plan.periodCents,
        periodStart: start,
        spentBefore: spentCents,
      };
}

/** `plan`, and any it was raised from, brought up to `date`. */
function planOn(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const spent = state.balances.spent.get(goalId) ?? 0;
  let current = plan;
  while (current.month < calendarDayMonth(date))
    current = nextMonthPlan(
      goalId,
      current,
      state,
      centsFor(state.forMonth, goalId, shiftIsoMonth(current.month, 1)),
    );
  current = withPeriodStarted(
    withSpendingNoted(current, date, spent),
    date,
    spent,
  );
  return current.raise === undefined
    ? current
    : {
        ...current,
        raise: {
          ...current.raise,
          from: planOn(goalId, current.raise.from, date, state),
        },
      };
}

/**
 * Brings each plan up to `date`. The replay stops on the 1st of each month
 * and on each period's first day (`ledgerEventDays`), so none is passed over.
 */
export function startPeriodPlans(
  plans: PeriodPlans,
  date: CalendarDay,
  state: ReplayState,
) {
  for (const [goalId, plan] of plans)
    plans.set(goalId, planOn(goalId, plan, date, state));
}

/**
 * Applies what changed on `date` in each Budget's amount or how it repeats,
 * to plans already brought up to that day (`startPeriodPlans`), and gives
 * back what it no longer needs (#1376). A new Budget begins its plan.
 * `spentThisMonth` reads what one spent since the month began, in cents.
 */
export function changePeriodPlans(
  plans: PeriodPlans,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  spentThisMonth: (goalId: string) => number,
  state: ChangingState,
) {
  for (const goal of goals) {
    if (!isBudget(goal) || isBill(goal)) continue;
    if (goal.createdAt !== undefined && goal.createdAt > date) continue;
    const inForce = cadenceOn(goal, date);
    const plan = plans.get(goal.id);
    const spent = spentThisMonth(goal.id);
    if (inForce === undefined) {
      settleMonthly(goal, plan, date, spent, state);
      plans.delete(goal.id);
      continue;
    }
    const current =
      plan === undefined
        ? firstPlan(goal, inForce, date, spent, state)
        : plan.periodCents === inForce.periodCents &&
            sameCadence(plan.cadence, inForce.cadence)
          ? plan
          : changedPlan(goal, plan, inForce, date, state);
    plans.set(goal.id, withExcessCounted(goal, current, date, state));
  }
}
