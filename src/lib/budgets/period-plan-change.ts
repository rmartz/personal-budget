/**
 * A Budget's period plan (`period-plan.ts`) on the day it begins, or how it
 * repeats changes: what its spending so far still counts for, what it has
 * left, and what it gives back.
 */
import { releaseBeyondNeed } from "@/lib/budgets/amount-release";
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import type { CadenceInForce } from "@/lib/budgets/cadence-allowance";
import {
  aheadCents,
  bufferAfter,
  type ChangingState,
  firstMonthNeedCents,
  heldCents,
  type PeriodPlan,
  plannedLeftCents,
  type ReplayState,
  type SpentByDay,
} from "@/lib/budgets/period-plan";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { periodContaining } from "@/lib/schedule";

/** What it had spent when `date` began, as `days` recorded it. */
function spentWhenBegan(
  days: readonly SpentByDay[],
  date: CalendarDay,
  spentCents: number,
): number {
  return days.find((day) => day.date >= date)?.spentCents ?? spentCents;
}

/** Whether two plans repeat the same way, on the same days or others. */
export function repeatsAlike(
  { cadence: a }: Pick<PeriodPlan, "cadence">,
  { cadence: b }: Pick<PeriodPlan, "cadence">,
): boolean {
  return a.unit === b.unit && a.every === b.every;
}

/** The plan of a Budget created on `date`, or first given an amount then. */
export function newPlan(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const month = calendarDayMonth(date);
  const collected = centsFor(state.forMonth, goal.id, month);
  const need = firstMonthNeedCents(cadence, periodCents, date);
  const bufferEnd = bufferAfter(cadence, periodCents, date);
  const spent = state.balances.spent.get(goal.id) ?? 0;
  return {
    ahead: aheadCents({ bufferEnd, cadence, month, periodCents, surplus: 0 }),
    bufferEnd,
    cadence,
    collects:
      goal.createdAt === date
        ? // Its opening is part of it (`newCollectedCents`), not taken yet.
          Math.max(need, collected)
        : collected + Math.max(0, need - heldCents(goal.id, month, state)),
    month,
    ownCents: periodCents,
    periodCents,
    periodStart: periodContaining(cadence, date)?.start,
    spentBefore: spent,
    spentByDay: [{ date, spentCents: spent }],
    surplus: 0,
  };
}

/**
 * The plan from `date` on once a Budget repeats another way. The current
 * period starts afresh with its whole amount, and keeps `carried`, what
 * earlier periods left or spent ahead, in cents. It gives back the rest of
 * what it no longer needs (#1376). While the month is short, what is left
 * stays at most `leftBefore`, what it had until then, if it had periods.
 */
export function restartedPlan(
  goal: BudgetLedgerSavingsGoal,
  inForce: CadenceInForce,
  carried: number,
  leftBefore: number | undefined,
  date: CalendarDay,
  state: ChangingState,
): PeriodPlan {
  const plan = newPlan(goal, inForce, date, state);
  const neededCents =
    firstMonthNeedCents(inForce.cadence, inForce.periodCents, date) + carried;
  const collected = centsFor(state.forMonth, goal.id, plan.month);
  const heldBefore = heldCents(goal.id, plan.month, state);
  const held = releaseBeyondNeed(
    goal.id,
    plan.month,
    { neededAheadCents: plan.ahead, neededCents },
    state,
  );
  const collectedNow = Math.max(0, collected + held - heldBefore);
  replaceCents(state.forMonth, goal.id, plan.month, collectedNow);
  const restarted = {
    ...plan,
    collects: collectedNow + Math.max(0, neededCents - held),
  };
  // The part of the period's amount that must wait for a deposit.
  const waiting =
    leftBefore === undefined || restarted.collects === collectedNow
      ? 0
      : Math.min(
          plan.periodCents,
          Math.max(0, plan.periodCents + carried - leftBefore),
        );
  return waiting === 0
    ? restarted
    : {
        ...restarted,
        raise: {
          aheadAt: centsFor(
            state.forMonth,
            goal.id,
            shiftIsoMonth(plan.month, 1),
          ),
          from: {
            ...restarted,
            collects: restarted.collects - waiting,
            ownCents: plan.ownCents - waiting,
          },
          unpaidAt: collectedNow,
        },
      };
}

/**
 * How `before`'s spending counts in the current period once its days move on
 * `date`: what of the period's amount is already used, and what the period
 * had spent when it started.
 *
 * - It keeps what the period had left, with what came over from the periods
 *   before it, so moving it to other days changes nothing by itself.
 * - Moved so that a new period has started since, it has that period's whole
 *   amount less what was spent in it and any spending ahead before it, if
 *   that is more.
 */
function spendingKept(
  goalId: string,
  cadence: PeriodPlan["cadence"],
  before: PeriodPlan,
  date: CalendarDay,
  state: ReplayState,
): Pick<PeriodPlan, "ownCents" | "spentBefore"> & { spentAlready: number } {
  const spent = state.balances.spent.get(goalId) ?? 0;
  const start = periodContaining(cadence, date)?.start;
  const { ownCents, periodCents, periodStart, spentBefore, spentByDay } =
    before;
  if (start === undefined || periodStart === undefined)
    return { ownCents: periodCents, spentAlready: 0, spentBefore: spent };
  const left = plannedLeftCents(goalId, before, date, state);
  const used = periodCents - left;
  if (start <= periodStart)
    return { ownCents, spentAlready: used, spentBefore };
  const spentAtStart = spentWhenBegan(spentByDay, start, spent);
  const spentSince = spent - spentAtStart;
  const aheadBefore = Math.max(0, -(left + spentSince));
  return {
    ownCents: periodCents,
    spentAlready: Math.min(used, spentSince + aheadBefore),
    // Spending an earlier move already counted in a period before this one
    // must not count again in this one.
    spentBefore: Math.max(spentBefore, spentAtStart),
  };
}

/**
 * `before` from `date` on, repeating the same way on other days with the same
 * amount. It keeps what it holds. Money the month no longer needs isn't left
 * to spend, or moving the days there and back would add to it each time: it
 * lowers the next months' collection (`surplus`).
 */
export function movedPlan(
  goalId: string,
  before: PeriodPlan,
  cadence: PeriodPlan["cadence"],
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const { month, periodCents, spentByDay } = before;
  const need = firstMonthNeedCents(cadence, periodCents, date);
  const { ownCents, spentAlready, spentBefore } = spendingKept(
    goalId,
    cadence,
    before,
    date,
    state,
  );
  const held = heldCents(goalId, month, state);
  const bufferEnd = bufferAfter(cadence, periodCents, date);
  // What it holds past what the month needs with the current period's spending.
  const surplus = Math.max(0, held + spentAlready - need);
  return {
    ahead: aheadCents({ bufferEnd, cadence, month, periodCents, surplus }),
    bufferEnd,
    cadence,
    collects:
      centsFor(state.forMonth, goalId, month) +
      Math.max(0, need - spentAlready - held),
    month,
    ownCents,
    periodCents,
    periodStart: periodContaining(cadence, date)?.start,
    // A raise still waiting for a deposit waits on the new days too.
    raise:
      before.raise === undefined
        ? undefined
        : {
            ...before.raise,
            from: movedPlan(goalId, before.raise.from, cadence, date, state),
          },
    spentBefore,
    spentByDay,
    surplus,
  };
}
