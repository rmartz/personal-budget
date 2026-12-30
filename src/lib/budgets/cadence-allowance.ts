/**
 * The smoothed monthly allowance of a budget or Bill with a cadence (#1291,
 * design section 4a), as the ledger replay collects it, and where each record
 * stands in the funding order. The arithmetic is `src/lib/schedule`'s
 * (docs/schedule.md); this module only feeds it what the replay holds.
 */
import { isDueDayPassedOver } from "@/lib/bills/due-payments";
import {
  dueDaysBeforeChange,
  type ScheduleChange,
  scheduleChangeIn,
} from "@/lib/budgets/schedule-change";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  type Cadence,
  capCents,
  dueDaysBetween,
  periodCountIn,
  projectFunding,
} from "@/lib/schedule";

/** A record's cadence in force on a day, with its period amount in cents. */
export interface CadenceInForce {
  cadence: Cadence;
  periodCents: number;
}

/**
 * What a record with a cadence collects for one month and the next, fixed
 * the first time the replay needs it in that month (`cadenceAllowance`).
 */
export interface CadenceAllowance {
  /** The month (`YYYY-MM`) it was worked out in: `now` is for this month. */
  month: string;
  /** What the record's settings were then, so a change works it out again. */
  settingsKey: string;
  /** Its allowance for the month: the section 4a rule, capped. */
  now: number;
  /** Its projected allowance for the next month, collected ahead. */
  ahead: number;
}

/**
 * How many of a Bill's due days in `month` are passed over, their payments
 * never written: those before it was created or while it was closed
 * (`isDueDayPassedOver`), and, in the month a new schedule took over on or
 * before `date`, the new schedule's due days it wrote no payment for
 * (`dueDaysBeforeChange`). 0 for a Budget, which writes no payments.
 */
function passedOverDueDays(
  goal: BudgetLedgerSavingsGoal,
  cadence: Cadence,
  month: string,
  date: CalendarDay,
): number {
  if (!isBill(goal)) return 0;
  const first = firstCalendarDayOfMonth(month);
  const last = lastCalendarDayOfIsoMonth(month);
  const change = scheduleChangeIn(goal, cadence, date);
  const unwritten =
    change !== undefined && calendarDayMonth(change.from) === month
      ? dueDaysBeforeChange(cadence, change).inForce
      : [];
  const mayPassOver =
    unwritten.length > 0 ||
    (goal.createdAt !== undefined && goal.createdAt > first) ||
    goal.closedPeriods.some((period) => period.reopenedAt > first);
  if (!mayPassOver) return 0;
  return dueDaysBetween(cadence, first, last).filter(
    (day) => isDueDayPassedOver(goal, day) || unwritten.includes(day),
  ).length;
}

/**
 * What a Bill's passed-over due days in the month of `date` would have cost,
 * in cents: the projection counts them as already held, since their payments
 * are never written. In the month a new schedule took over, the old
 * schedule's payments on or before it are taken off again: they were written, and
 * the projection, which reads only the new schedule, doesn't count them.
 * 0 for a Budget or without a cadence.
 */
export function passedOverCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): number {
  const inForce = cadenceOn(goal, date);
  if (inForce === undefined) return 0;
  const passedOver =
    passedOverDueDays(goal, inForce.cadence, calendarDayMonth(date), date) *
    inForce.periodCents;
  const change = isBill(goal)
    ? scheduleChangeIn(goal, inForce.cadence, date)
    : undefined;
  return change === undefined
    ? passedOver
    : passedOver -
        oldScheduleWritten(goal, inForce.cadence, change) *
          change.before.periodCents;
}

/**
 * How many of the old schedule's payments a mid-month change left written
 * in its month (`dueDaysBeforeChange`), leaving out passed-over days.
 */
function oldScheduleWritten(
  goal: BudgetLedgerSavingsGoal,
  cadence: Cadence,
  change: ScheduleChange,
): number {
  return dueDaysBeforeChange(cadence, change).before.filter(
    (day) => !isDueDayPassedOver(goal, day),
  ).length;
}

/**
 * What a Bill's hints and target project from in the month of `date`, in
 * cents, given what it held when the month began: no more than its cap,
 * since the rest goes back to the ledger, plus what the month's passed-over
 * due days would have cost (`passedOverCents`).
 */
export function projectedFromCents(
  bill: BudgetLedgerSavingsGoal,
  heldAtMonthStart: number,
  date: CalendarDay,
): number {
  return (
    Math.min(heldAtMonthStart, cadenceCapCents(bill, date) ?? Infinity) +
    passedOverCents(bill, date)
  );
}

/** The record's cadence on `date`, or undefined on a monthly budget. */
export function cadenceOn(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): CadenceInForce | undefined {
  const { cadence, periodAmount } = goalSettingsOn(goal, date);
  if (cadence === undefined || periodAmount === undefined) return undefined;
  return { cadence, periodCents: dollarsToWholeCents(periodAmount) };
}

/**
 * The record's derived cap on `date` (section 4a), in cents: the most it may
 * hold at the start of a month, after its allowance. Undefined without a
 * cadence.
 */
export function cadenceCapCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): number | undefined {
  const inForce = cadenceOn(goal, date);
  return inForce === undefined
    ? undefined
    : capCents(inForce.cadence, inForce.periodCents);
}

/**
 * What a record with a cadence collects for the month of `date` and for the
 * next, in cents, or undefined on a monthly budget. Each month's allowance
 * comes from what the record held when the month began, before any of its
 * allowance (`heldBefore`), so spending during the month never changes it.
 * It is worked out once per month, the first time the replay asks, and kept
 * in `memo`: projecting 36 months ahead on every deposit would cost far more
 * than the replay itself. Next month's figure is projected from this month,
 * as the projection rows a hint shows are.
 */
export function cadenceAllowance(
  memo: Map<string, CadenceAllowance>,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  heldBefore: () => number,
): CadenceAllowance | undefined {
  const inForce = cadenceOn(goal, date);
  if (inForce === undefined) return undefined;
  const month = calendarDayMonth(date);
  const settingsKey = JSON.stringify(inForce);
  const kept = memo.get(goal.id);
  if (kept?.month === month && kept.settingsKey === settingsKey) return kept;
  const { targetAmount } = goalSettingsOn(goal, date);
  // A Bill holds up to its derived cap. A Budget's own cap bounds it, never
  // below the derived one, and one with no cap (#1082) carries over all it
  // doesn't spend, as `goalCapCents` has it.
  const derived = capCents(inForce.cadence, inForce.periodCents);
  const cap = isBill(goal)
    ? derived
    : targetAmount === undefined
      ? Infinity
      : Math.max(derived, dollarsToWholeCents(targetAmount));
  // A payment never written needs no money: the projection, which spends
  // every period of the month, is told the record already holds it.
  const passedOver = passedOverCents(goal, date);
  const [thisMonth, nextMonth] = projectFunding(
    inForce.cadence,
    inForce.periodCents,
    heldBefore() + passedOver,
    month,
    2,
    cap,
  );
  const allowance = {
    ahead: nextMonth?.allowanceCents ?? 0,
    month,
    now: thisMonth?.allowanceCents ?? 0,
    settingsKey,
  };
  memo.set(goal.id, allowance);
  return allowance;
}

/**
 * What a record held when the month of `date` began, before its allowance
 * for it, in cents: what it holds now, with this month's spending added
 * back and what it has collected for this month and the next taken off.
 */
export function heldBeforeAllowanceCents(
  goalId: string,
  balances: GoalBalances,
  spentAtMonthStart: number,
  collectedThisMonth: number,
  collectedNextMonth: number,
): number {
  return (
    (balances.funded.get(goalId) ?? 0) -
    spentAtMonthStart -
    collectedThisMonth -
    collectedNextMonth
  );
}

/**
 * Where a budget stands in a collection pass's order (design section 1):
 * 0 for a Bill with a payment due in the month the pass collects for, 1 for
 * any other budget, 2 for a Bill with none then (a due day passed over, as
 * `duePaymentWrites` does, isn't one). Priority orders each tier.
 */
export function fundingTier(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  pass: "ahead" | "now",
): number {
  if (!isBill(goal)) return 1;
  const inForce = cadenceOn(goal, date);
  if (inForce === undefined) return 1;
  const month = calendarDayMonth(date);
  const forMonth = pass === "now" ? month : shiftIsoMonth(month, 1);
  // A mid-month change's old payments this month were due too.
  const change = scheduleChangeIn(goal, inForce.cadence, date);
  const oldDue =
    change !== undefined && calendarDayMonth(change.from) === forMonth
      ? oldScheduleWritten(goal, inForce.cadence, change)
      : 0;
  return periodCountIn(inForce.cadence, forMonth) + oldDue >
    passedOverDueDays(goal, inForce.cadence, forMonth, date)
    ? 0
    : 2;
}
