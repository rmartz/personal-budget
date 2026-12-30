/**
 * What a Budget with a cadence (#1307) collects each month and has left in
 * its current period, as the ledger replay follows it (docs/schedule.md, "A
 * Budget that repeats faster than monthly"). Bills have their own rules
 * (`cadence-allowance.ts`), and a monthly Budget needs none of this.
 */
import {
  type BudgetMonthCollections,
  centsFor,
  setCents,
} from "@/lib/budgets/budget-months";
import {
  type CadenceInForce,
  cadenceOn,
} from "@/lib/budgets/cadence-allowance";
import {
  type CalendarDay,
  calendarDayMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  type BudgetPeriodFigures,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  allowanceCents,
  type Cadence,
  periodContaining,
  periodCountIn,
  periodsLeftInMonth,
  proratedSetAsideCents,
} from "@/lib/schedule";

/** One Budget's plan for a month, in cents. */
export interface PeriodPlan extends CadenceInForce {
  /** The month (`YYYY-MM`) it is for. */
  month: string;
  /** What it collects for the month, whatever it spends. */
  collects: number;
  /** What it collects ahead for the next month. */
  ahead: number;
  /** What it keeps past the month's periods, for months with more of them. */
  bufferEnd: number;
  /** The day the current period started, if one has. */
  periodStart: CalendarDay | undefined;
  /** What it had spent when the current period started. */
  spentBefore: number;
}

/** Each Budget's plan, by its id. */
export type PeriodPlans = Map<string, PeriodPlan>;

/** What the plans read of the replay. */
interface ReplayState {
  balances: GoalBalances;
  forMonth: BudgetMonthCollections;
}

/** Whether `goal` follows a period plan on `date`. */
function hasPeriods(goal: BudgetLedgerSavingsGoal, date: CalendarDay): boolean {
  return isBudget(goal) && !isBill(goal) && cadenceOn(goal, date) !== undefined;
}

/**
 * What a Budget needs from `date` through its month's end, in cents, holding
 * nothing: its current period, the periods that start later in the month and
 * the buffer next month begins with. What a new Budget asks for, as a
 * monthly one asks for its whole first month.
 */
export function firstMonthNeedCents(
  cadence: Cadence,
  periodCents: number,
  date: CalendarDay,
): number {
  const current = periodContaining(cadence, date) === undefined ? 0 : 1;
  return (
    (current + periodsLeftInMonth(cadence, date)) * periodCents +
    bufferAfter(cadence, periodCents, date)
  );
}

/** The least it can hold when the month after `date`'s begins, in cents. */
function bufferAfter(
  cadence: Cadence,
  periodCents: number,
  date: CalendarDay,
): number {
  return proratedSetAsideCents(
    cadence,
    periodCents,
    shiftIsoMonth(calendarDayMonth(date), 1),
  );
}

/** What it holds unspent, leaving out what it collected for later months. */
function heldCents(
  goalId: string,
  month: string,
  { balances, forMonth }: ReplayState,
): number {
  return (
    (balances.funded.get(goalId) ?? 0) -
    (balances.spent.get(goalId) ?? 0) -
    centsFor(forMonth, goalId, shiftIsoMonth(month, 1))
  );
}

/** What the plan's month has still to collect. */
function shortCents(
  goalId: string,
  plan: PeriodPlan,
  forMonth: BudgetMonthCollections,
): number {
  return Math.max(0, plan.collects - centsFor(forMonth, goalId, plan.month));
}

/**
 * What the periods through `date`'s have left, once the month has collected
 * all it should: what the Budget holds, less what its later periods and its
 * buffer need. Below zero once it has spent ahead.
 */
function plannedLeftCents(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): number {
  return (
    heldCents(goalId, plan.month, state) +
    shortCents(goalId, plan, state.forMonth) -
    periodsLeftInMonth(plan.cadence, date) * plan.periodCents -
    plan.bufferEnd
  );
}

/** What the current period has not spent of its own amount. */
function ownLeftCents(plan: PeriodPlan, spentCents: number): number {
  return plan.periodStart === undefined
    ? 0
    : Math.max(0, plan.periodCents - (spentCents - plan.spentBefore));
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

/**
 * The plan from `date` on, for a Budget created that day or whose cadence or
 * amount changed on it. It keeps what it holds. A new cadence starts the
 * current period afresh with its whole amount, and a new amount on the same
 * cadence changes the current period's by the difference. What it holds
 * beyond what the month still needs is left to spend.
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
  const period = periodContaining(cadence, date);
  const need = firstMonthNeedCents(cadence, periodCents, date);
  const isKept = before !== undefined && sameCadence(before.cadence, cadence);
  // On a kept cadence the current period keeps what it had spent, and what
  // came over from the periods before it.
  const spentAlready =
    isKept && period !== undefined
      ? before.periodCents - plannedLeftCents(goal.id, before, date, state)
      : 0;
  const isNew = goal.createdAt === date;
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
    collects: isNew
      ? // Its opening is part of it (`newCollectedCents`), not taken yet.
        Math.max(need, collected)
      : collected + Math.max(0, need - spentAlready - held),
    month,
    periodCents,
    periodStart: period?.start,
    spentBefore: isKept
      ? before.spentBefore
      : (state.balances.spent.get(goal.id) ?? 0),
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
        spentBefore: state.balances.spent.get(goal.id) ?? 0,
      };
    plans.set(goal.id, plan);
    countExcessAsCollected(goal, plan, date, state);
  }
}

/**
 * What a Budget may hold on `date` beyond its carryover cap, in cents: its
 * current period's own amount less that period's spending, what its later
 * periods this month and its buffer need, and what it collected for next
 * month. So the cap limits only what earlier periods left. `spentCents` is
 * everything it has spent.
 */
export function periodHeadroomCents(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  spentCents: number,
  forMonth: BudgetMonthCollections,
): number {
  return (
    centsFor(forMonth, goalId, shiftIsoMonth(plan.month, 1)) +
    ownLeftCents(plan, spentCents) +
    periodsLeftInMonth(plan.cadence, date) * plan.periodCents +
    plan.bufferEnd
  );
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
        plannedLeftCents(goalId, plan, date, state),
        heldCents(goalId, plan.month, state),
      );
      const own = ownLeftCents(plan, state.balances.spent.get(goalId) ?? 0);
      return [
        [
          goalId,
          {
            availableAmount: available / 100,
            carriedOverAmount: Math.max(0, available - own) / 100,
            end: period.end,
            nextMonthTarget: plan.ahead / 100,
            start: period.start,
          },
        ],
      ];
    }),
  );
}
