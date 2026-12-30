/**
 * How the ledger replay carries each Budget's period plan (`period-plan.ts`)
 * from day to day: into the next month and period, and through a change of
 * its amount or of how it repeats.
 */
import { centsFor, setCents } from "@/lib/budgets/budget-months";
import {
  type CadenceInForce,
  cadenceOn,
} from "@/lib/budgets/cadence-allowance";
import {
  bufferAfter,
  firstMonthNeedCents,
  heldCents,
  ownLeftCents,
  type PeriodPlan,
  type PeriodPlans,
  plannedLeftCents,
  type ReplayState,
  shortCents,
  type SpentByDay,
} from "@/lib/budgets/period-plan";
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
  const buffer = held - left;
  const { cadence, periodCents } = plan;
  const month = shiftIsoMonth(plan.month, 1);
  const allowance = allowanceCents(cadence, periodCents, buffer, month);
  const bufferEnd =
    buffer + allowance - periodCountIn(cadence, month) * periodCents;
  return {
    ...plan,
    ahead: allowanceCents(
      cadence,
      periodCents,
      bufferEnd,
      shiftIsoMonth(month, 1),
    ),
    bufferEnd,
    // It may have collected more ahead, before its amount was lowered.
    collects: Math.max(allowance, centsFor(state.forMonth, goalId, month)),
    month,
  };
}

/** What it had spent when `date` began, as `days` recorded it. */
function spentWhenBegan(
  days: readonly SpentByDay[],
  date: CalendarDay,
  spentCents: number,
): number {
  return days.find((day) => day.date >= date)?.spentCents ?? spentCents;
}

/**
 * How `before`'s spending counts in the current period once its cadence or
 * amount changes on `date`: what of the period's amount is already used,
 * what it had spent when the period started, and the spending it knows by day.
 *
 * - A new plan, or one that repeats another way, starts afresh from `date`.
 * - Otherwise it keeps what the period had left, with what came over from the
 *   periods before it, so moving it to other days changes nothing by itself.
 * - Moved so that a new period has started since, it has that period's whole
 *   amount less what was spent in it and any spending ahead before it, if
 *   that is more.
 */
function spendingKept(
  goalId: string,
  { cadence }: CadenceInForce,
  before: PeriodPlan | undefined,
  date: CalendarDay,
  state: ReplayState,
): Pick<PeriodPlan, "spentBefore" | "spentByDay"> & { spentAlready: number } {
  const spent = state.balances.spent.get(goalId) ?? 0;
  const start = periodContaining(cadence, date)?.start;
  const startBefore =
    before === undefined
      ? undefined
      : periodContaining(before.cadence, date)?.start;
  if (
    before === undefined ||
    start === undefined ||
    startBefore === undefined ||
    before.cadence.unit !== cadence.unit ||
    before.cadence.every !== cadence.every
  )
    return {
      spentAlready: 0,
      spentBefore: spent,
      spentByDay: [{ date, spentCents: spent }],
    };
  const { spentByDay } = before;
  const left = plannedLeftCents(goalId, before, date, state);
  const used = before.periodCents - left;
  if (start <= startBefore)
    return {
      spentAlready: used,
      // Its old period may start today, which `before` doesn't count yet.
      spentBefore:
        startBefore === before.periodStart ? before.spentBefore : spent,
      spentByDay,
    };
  const spentBefore = spentWhenBegan(spentByDay, start, spent);
  const spentSince = spent - spentBefore;
  const aheadBefore = Math.max(0, -(left + spentSince));
  return {
    spentAlready: Math.min(used, spentSince + aheadBefore),
    spentBefore,
    spentByDay,
  };
}

/**
 * The plan from `date` on, for a Budget created that day or whose cadence or
 * amount changed on it. It keeps what it holds. Repeating another way starts
 * the current period afresh with its whole amount. A new amount changes the
 * current period's by the difference, and the same repeat on other days keeps
 * what was left (`spendingKept`). What it holds beyond what the month still
 * needs is left to spend.
 */
function planFrom(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  before: PeriodPlan | undefined,
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const month = calendarDayMonth(date);
  const collected = centsFor(state.forMonth, goal.id, month);
  const need = firstMonthNeedCents(cadence, periodCents, date);
  const { spentAlready, spentBefore, spentByDay } = spendingKept(
    goal.id,
    { cadence, periodCents },
    before,
    date,
    state,
  );
  const held = heldCents(goal.id, month, state);
  const bufferEnd = bufferAfter(cadence, periodCents, date);
  return {
    ahead: allowanceCents(
      cadence,
      periodCents,
      bufferEnd,
      shiftIsoMonth(month, 1),
    ),
    bufferEnd,
    cadence,
    collects:
      goal.createdAt === date
        ? // Its opening is part of it (`newCollectedCents`), not taken yet.
          Math.max(need, collected)
        : collected + Math.max(0, need - spentAlready - held),
    month,
    periodCents,
    periodStart: periodContaining(cadence, date)?.start,
    spentBefore,
    spentByDay,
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
