/**
 * What a Budget with a cadence (#1307) collects each month and has left in
 * its current period, as the ledger replay follows it (docs/schedule.md, "A
 * Budget that repeats faster than monthly"). Bills have their own rules
 * (`cadence-allowance.ts`), and a monthly Budget needs none of this.
 * `period-plan-steps.ts` carries a plan from day to day,
 * `period-plan-change.ts` through a change of cadence, and
 * `period-plan-amount.ts` through a change of amount. What it shows is in
 * `period-figures.ts`.
 */
import {
  type BudgetMonthCollections,
  centsFor,
} from "@/lib/budgets/budget-months";
import type { CadenceInForce } from "@/lib/budgets/cadence-allowance";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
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
   * The current period's own amount. Above `periodCents` when the amount was
   * lowered after more than that was spent, since money already spent stays
   * paid for, and below it when its month ended before it was all collected
   * (#1376).
   */
  ownCents: number;
  /** A raise the month has still to collect the difference for (#1376). */
  raise?: WaitingRaise;
  /**
   * What it had spent when each of the last days the replay stopped on began,
   * oldest first: every day it spent on is one.
   */
  spentByDay: readonly SpentByDay[];
}

/** A raise of a Budget's need that waits for a deposit (#1376). */
export interface WaitingRaise {
  /** The plan before it, which what is left to spend follows until then. */
  from: PeriodPlan;
  /**
   * What the month had collected when it was raised, while no deposit has paid
   * any of it; undefined once one has.
   */
  unpaidAt: number | undefined;
}

/** Each Budget's plan, by its id. */
export type PeriodPlans = Map<string, PeriodPlan>;

/** What the plans read of the replay. */
export interface ReplayState {
  balances: GoalBalances;
  forMonth: BudgetMonthCollections;
}

/** The replay as a change of amount acts on it (#1376). */
export interface ChangingState extends ReplayState {
  /** Takes money a Budget no longer needs off its funding, to be shared. */
  release: (goalId: string, cents: number) => void;
  /**
   * Counts what a Budget lowered that day spends that day, which counts as
   * spent before the change. Call it once its month and period have started.
   */
  spendBeforeChange: (goal: BudgetLedgerSavingsGoal) => void;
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

/** The current period's own amount less its spending, below zero past it. */
export function ownBalanceCents(plan: PeriodPlan, spentCents: number): number {
  return plan.periodStart === undefined
    ? 0
    : plan.ownCents - (spentCents - plan.spentBefore);
}

/** What the current period has not spent of its own amount. */
export function ownLeftCents(plan: PeriodPlan, spentCents: number): number {
  return Math.max(0, ownBalanceCents(plan, spentCents));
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
