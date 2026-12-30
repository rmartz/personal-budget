/**
 * How the ledger replay carries each Budget's period plan (`period-plan.ts`)
 * from day to day, into the next month and period. `period-plan-change.ts`
 * begins one, and carries it through a change of its amount or its cadence.
 */
import { centsFor, setCents } from "@/lib/budgets/budget-months";
import { cadenceOn } from "@/lib/budgets/cadence-allowance";
import {
  aheadCents,
  heldCents,
  ownLeftCents,
  type PeriodPlan,
  type PeriodPlans,
  plannedLeftCents,
  type ReplayState,
  shortCents,
} from "@/lib/budgets/period-plan";
import { planFrom } from "@/lib/budgets/period-plan-change";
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
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  allowanceCents,
  periodContaining,
  periodCountIn,
} from "@/lib/schedule";

/** Whether `goal` follows a period plan on `date`. */
function hasPeriods(goal: BudgetLedgerSavingsGoal, date: CalendarDay): boolean {
  return isBudget(goal) && !isBill(goal) && cadenceOn(goal, date) !== undefined;
}

/**
 * The plan for the month after `plan`'s, begun on its 1st. What the last
 * period left or overspent stays the user's: the month collects as if that
 * period had spent exactly its amount, so spending never changes what a
 * Budget collects. What it never collected isn't owed to its periods.
 */
function nextMonthPlan(
  goalId: string,
  plan: PeriodPlan,
  state: ReplayState,
): PeriodPlan {
  const held = heldCents(goalId, plan.month, state);
  const left = Math.min(
    held,
    plannedLeftCents(
      goalId,
      plan,
      lastCalendarDayOfIsoMonth(plan.month),
      state,
    ),
  );
  const kept = held - left;
  const freed = Math.min(plan.surplus, kept);
  const buffer = kept - freed;
  const { cadence, periodCents } = plan;
  const month = shiftIsoMonth(plan.month, 1);
  const allowance = allowanceCents(cadence, periodCents, buffer, month);
  const bufferEnd =
    buffer + allowance - periodCountIn(cadence, month) * periodCents;
  // It may have collected more ahead, before its amount or days changed.
  const collects = Math.max(
    allowance - freed,
    centsFor(state.forMonth, goalId, month),
  );
  // What the month didn't use of it, and what it collected ahead past its
  // need, wait for the one after.
  const surplus = freed + collects - allowance;
  return {
    ...plan,
    ahead: aheadCents({ bufferEnd, cadence, month, periodCents, surplus }),
    bufferEnd,
    collects,
    month,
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

/**
 * Counts leftover money above a Budget's carryover cap towards what its
 * month has still to collect, so only what the month doesn't need goes back
 * to the ledger (`periodHeadroomCents`).
 */
function countExcessAsCollected(
  goal: BudgetLedgerSavingsGoal,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
) {
  const { targetAmount } = goalSettingsOn(goal, date);
  if (targetAmount === undefined) return;
  const carried =
    plannedLeftCents(goal.id, plan, date, state) -
    ownLeftCents(plan, state.balances.spent.get(goal.id) ?? 0);
  const counted = Math.min(
    shortCents(goal.id, plan, state.forMonth),
    carried - dollarsToWholeCents(targetAmount),
  );
  if (counted > 0)
    setCents(
      state.forMonth,
      goal.id,
      plan.month,
      centsFor(state.forMonth, goal.id, plan.month) + counted,
    );
}

/**
 * Brings each Budget's plan up to `date`, before anything that day settles.
 * The replay stops on the 1st of each month and on each period's first day
 * (`ledgerEventDays`), so no month or period is passed over.
 */
export function startPeriodPlans(
  plans: PeriodPlans,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  state: ReplayState,
) {
  for (const goal of goals) {
    if (goal.createdAt !== undefined && goal.createdAt > date) continue;
    const inForce = cadenceOn(goal, date);
    if (inForce === undefined || !hasPeriods(goal, date)) {
      plans.delete(goal.id);
      continue;
    }
    let plan = plans.get(goal.id);
    while (plan !== undefined && plan.month < calendarDayMonth(date))
      plan = nextMonthPlan(goal.id, plan, state);
    const spent = state.balances.spent.get(goal.id) ?? 0;
    if (plan !== undefined) plan = withSpendingNoted(plan, date, spent);
    if (
      plan?.periodCents !== inForce.periodCents ||
      !sameCadence(plan.cadence, inForce.cadence)
    )
      plan = planFrom(goal, inForce, plan, date, state);
    const start = periodContaining(plan.cadence, date)?.start;
    if (start !== plan.periodStart)
      plan = {
        ...plan,
        periodStart: start,
        spentBefore: spent,
      };
    plans.set(goal.id, plan);
    countExcessAsCollected(goal, plan, date, state);
  }
}
