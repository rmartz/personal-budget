/**
 * What a Budget with a cadence (#1307) collects each month and has left in
 * its current period, as the ledger replay follows it (docs/schedule.md, "A
 * Budget that repeats faster than monthly"). Bills have their own rules
 * (`cadence-allowance.ts`), and a monthly Budget needs none of this.
 * `period-plan-steps.ts` carries a plan from day to day, and
 * `period-plan-change.ts` through a change of amount or cadence.
 */
import {
  type BudgetMonthCollections,
  centsFor,
} from "@/lib/budgets/budget-months";
import type { CadenceInForce } from "@/lib/budgets/cadence-allowance";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetPeriodFigures } from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import {
  allowanceCents,
  type Cadence,
  periodContaining,
  periodsLeftInMonth,
  proratedSetAsideCents,
} from "@/lib/schedule";

/** What a Budget had spent when `date` began, in cents. */
export interface SpentByDay {
  date: CalendarDay;
  spentCents: number;
}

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
  /**
   * What moving its periods to other days freed, 0 if nothing: neither left
   * to spend nor hidden for good, since the next months collect that much
   * less.
   */
  surplus: number;
  /** The day the current period started, if one has. */
  periodStart: CalendarDay | undefined;
  /** What it had spent when the current period started. */
  spentBefore: number;
  /**
   * What it had spent when each of the last days the replay stopped on began,
   * oldest first: every day it spent on is one.
   */
  spentByDay: readonly SpentByDay[];
}

/** Each Budget's plan, by its id. */
export type PeriodPlans = Map<string, PeriodPlan>;

/** What the plans read of the replay. */
export interface ReplayState {
  balances: GoalBalances;
  forMonth: BudgetMonthCollections;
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
export function bufferAfter(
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
export function heldCents(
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
export function shortCents(
  goalId: string,
  plan: PeriodPlan,
  forMonth: BudgetMonthCollections,
): number {
  return Math.max(0, plan.collects - centsFor(forMonth, goalId, plan.month));
}

/**
 * What the periods through `date`'s have left, once the month has collected
 * all it should: what the Budget holds, less what its later periods and its
 * buffer need and what a move freed. Below zero once it has spent ahead.
 */
export function plannedLeftCents(
  goalId: string,
  plan: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): number {
  return (
    heldCents(goalId, plan.month, state) +
    shortCents(goalId, plan, state.forMonth) -
    periodsLeftInMonth(plan.cadence, date) * plan.periodCents -
    plan.bufferEnd -
    plan.surplus
  );
}

/** What the current period has not spent of its own amount. */
export function ownLeftCents(plan: PeriodPlan, spentCents: number): number {
  return plan.periodStart === undefined
    ? 0
    : Math.max(0, plan.periodCents - (spentCents - plan.spentBefore));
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
    plan.bufferEnd +
    plan.surplus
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

/** What a plan collects ahead for the month after its own. */
export function aheadCents({
  bufferEnd,
  cadence,
  month,
  periodCents,
  surplus,
}: Pick<
  PeriodPlan,
  "bufferEnd" | "cadence" | "month" | "periodCents" | "surplus"
>): number {
  return Math.max(
    0,
    allowanceCents(cadence, periodCents, bufferEnd, shiftIsoMonth(month, 1)) -
      surplus,
  );
}
