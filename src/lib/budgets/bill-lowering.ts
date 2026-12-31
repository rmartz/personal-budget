/**
 * What a lowered Bill gives back (#1376): everything beyond what the same
 * Bill would need if it had always had the new amount.
 */
import {
  type CadenceInForce,
  cadenceOn,
  monthNeed,
} from "@/lib/budgets/bill-need";
import { NO_PAYMENTS, type PaidDueDay } from "@/lib/budgets/bill-payments";
import type { CollectedCents } from "@/lib/budgets/budget-allowance";
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import { cadenceAllowance } from "@/lib/budgets/cadence-allowance";
import {
  type CalendarDay,
  calendarDayMonth,
  isoMonthsBetween,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { cadenceSince, capCents, projectFunding } from "@/lib/schedule";

/**
 * The anchor of the first schedule a Bill had. One changed the day it was
 * created was never its schedule.
 */
function firstDueOn(
  { createdAt, priorSettings = {} }: BudgetLedgerSavingsGoal,
  { cadence }: CadenceInForce,
): CalendarDay {
  const [first] = Object.keys(priorSettings)
    .filter((day) => day !== createdAt)
    .sort()
    .flatMap((day) => priorSettings[day]?.cadence ?? []);
  return (first ?? cadence).anchorOn;
}

// By Bill and month, `heldIfAlways`: each opening's replay asks for it again.
const HELD_IF_ALWAYS = new WeakMap<
  BudgetLedgerSavingsGoal,
  Map<string, number>
>();

/**
 * What a Bill would have held as `month` began if it had always had the
 * settings `inForce`, with every month's allowance collected, in cents.
 */
function heldIfAlways(
  goal: BudgetLedgerSavingsGoal,
  createdAt: CalendarDay,
  inForce: CadenceInForce,
  month: string,
): number {
  const known = HELD_IF_ALWAYS.get(goal) ?? new Map<string, number>();
  HELD_IF_ALWAYS.set(goal, known);
  const key = JSON.stringify([month, inForce]);
  const kept = known.get(key);
  if (kept !== undefined) return kept;
  const { periodCents } = inForce;
  // A new schedule's anchor is its own first due day: what it would have paid
  // since the Bill's first one counts too.
  const cadence = cadenceSince(inForce.cadence, firstDueOn(goal, inForce));
  const createdMonth = calendarDayMonth(createdAt);
  const opened = Math.min(
    dollarsToWholeCents(goal.openingAmount ?? 0),
    capCents(cadence, periodCents),
  );
  const months = isoMonthsBetween(createdMonth, month);
  const passedOver = () =>
    monthNeed(
      { ...goal, priorSettings: undefined },
      { cadence, periodCents },
      NO_PAYMENTS,
      createdAt,
    ).passedOverCents;
  const held =
    months <= 0
      ? opened
      : (projectFunding(
          cadence,
          periodCents,
          opened + passedOver(),
          createdMonth,
          months,
        ).at(-1)?.carriedCents ?? 0);
  known.set(key, held);
  return held;
}

/**
 * How much of `heldBefore`, what a Bill held when the month of `date` began,
 * it keeps once lowered on `date` (#1376), in cents: at most what it would
 * have held if it had always had the settings in force (`heldIfAlways`).
 * What this month's payments cost beyond the new schedule stays too, since
 * money spent is never given back. What it opened with counts as it was
 * entered.
 */
export function heldOnceLowered(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  paid: readonly PaidDueDay[],
  heldBefore: number,
): number {
  const inForce = cadenceOn(goal, date);
  if (inForce === undefined || goal.createdAt === undefined) return heldBefore;
  const always = heldIfAlways(
    goal,
    goal.createdAt,
    inForce,
    calendarDayMonth(date),
  );
  const need = monthNeed(goal, inForce, paid, date);
  return Math.min(
    heldBefore,
    Math.max(0, always + need.passedOverCents - need.offScheduleCents),
  );
}

/**
 * Lowers a Bill on `date`, whose spending that day already counts. Its need is
 * what it would have held as the month began (`heldOnceLowered`) and both
 * months' allowances from there. `release` takes off what it has beyond that
 * and hasn't spent. The rest is booked in that order, so a later raise or
 * deposit starts from what it really holds (#1358).
 */
export function lowerBill(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  { funded, spent }: GoalBalances,
  release: (goalId: string, cents: number) => void,
) {
  const { held, paid } = collected.bills;
  const month = calendarDayMonth(date);
  const nextMonth = shiftIsoMonth(month, 1);
  const kept = heldOnceLowered(
    goal,
    date,
    paid.get(goal.id) ?? NO_PAYMENTS,
    held.get(goal.id) ?? 0,
  );
  const allowance = cadenceAllowance(
    collected.cadence,
    goal,
    date,
    paid.get(goal.id) ?? NO_PAYMENTS,
    kept,
  );
  if (allowance === undefined) return;
  const fundedCents = funded.get(goal.id) ?? 0;
  const spentBefore = collected.spentAtMonthStart.get(goal.id) ?? 0;
  const hasNow = fundedCents - spentBefore;
  const unspent = Math.max(0, fundedCents - (spent.get(goal.id) ?? 0));
  const givenBack = Math.min(
    unspent,
    Math.max(0, hasNow - kept - allowance.now - allowance.ahead),
  );
  release(goal.id, givenBack);
  const left = hasNow - givenBack;
  const now = Math.min(allowance.now, Math.max(0, left - kept));
  const ahead = Math.min(allowance.ahead, Math.max(0, left - kept - now));
  held.set(goal.id, left - now - ahead);
  for (const [forMonth, cents] of [
    [month, now],
    [nextMonth, ahead],
  ] as const)
    replaceCents(collected.forMonth, goal.id, forMonth, cents);
}

/**
 * Books what a Bill still has after money past its cap left on `date`: what it
 * held when the month began and next month's collection stay, so what left
 * comes off this month's.
 */
export function bookBill(
  collected: CollectedCents,
  goalId: string,
  date: CalendarDay,
  { funded }: GoalBalances,
) {
  const month = calendarDayMonth(date);
  const cents =
    (funded.get(goalId) ?? 0) -
    (collected.spentAtMonthStart.get(goalId) ?? 0) -
    (collected.bills.held.get(goalId) ?? 0) -
    centsFor(collected.forMonth, goalId, shiftIsoMonth(month, 1));
  replaceCents(collected.forMonth, goalId, month, Math.max(0, cents));
}
