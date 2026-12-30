/**
 * A Budget's period plan (`period-plan.ts`) on the day it begins, or its
 * amount or how it repeats changes: what its spending so far still counts
 * for, and what it has left.
 */
import { centsFor } from "@/lib/budgets/budget-months";
import type { CadenceInForce } from "@/lib/budgets/cadence-allowance";
import {
  aheadCents,
  bufferAfter,
  firstMonthNeedCents,
  heldCents,
  type PeriodPlan,
  plannedLeftCents,
  type ReplayState,
  type SpentByDay,
} from "@/lib/budgets/period-plan";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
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
): Pick<PeriodPlan, "spentBefore" | "spentByDay"> & {
  /** Whether its periods start afresh, repeating another way. */
  restarts: boolean;
  spentAlready: number;
} {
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
      restarts: true,
      spentAlready: 0,
      spentBefore: spent,
      spentByDay: [{ date, spentCents: spent }],
    };
  const { spentByDay } = before;
  const left = plannedLeftCents(goalId, before, date, state);
  const used = before.periodCents - left;
  if (start <= startBefore)
    return {
      restarts: false,
      spentAlready: used,
      // Its old period may start today, which `before` doesn't count yet.
      spentBefore:
        startBefore === before.periodStart ? before.spentBefore : spent,
      spentByDay,
    };
  const spentAtStart = spentWhenBegan(spentByDay, start, spent);
  const spentSince = spent - spentAtStart;
  const aheadBefore = Math.max(0, -(left + spentSince));
  return {
    restarts: false,
    spentAlready: Math.min(used, spentSince + aheadBefore),
    // Spending an earlier move already counted in a period before this one
    // must not count again in this one.
    spentBefore: Math.max(before.spentBefore, spentAtStart),
    spentByDay,
  };
}

/**
 * The plan from `date` on, for a Budget created that day or whose cadence or
 * amount changed on it. It keeps what it holds. Repeating another way starts
 * the current period afresh with its whole amount. A new amount changes the
 * current period's by the difference, and the same repeat on other days keeps
 * what was left (`spendingKept`). What either frees lowers the next months'
 * collection. Only when it repeats another way is what the month doesn't need
 * left to spend.
 */
export function planFrom(
  goal: BudgetLedgerSavingsGoal,
  { cadence, periodCents }: CadenceInForce,
  before: PeriodPlan | undefined,
  date: CalendarDay,
  state: ReplayState,
): PeriodPlan {
  const month = calendarDayMonth(date);
  const collected = centsFor(state.forMonth, goal.id, month);
  const need = firstMonthNeedCents(cadence, periodCents, date);
  const { restarts, spentAlready, spentBefore, spentByDay } = spendingKept(
    goal.id,
    { cadence, periodCents },
    before,
    date,
    state,
  );
  const held = heldCents(goal.id, month, state);
  const bufferEnd = bufferAfter(cadence, periodCents, date);
  // What it holds past what the month needs with the current period's spending.
  const beyondNeed = Math.max(0, held + spentAlready - need);
  // What a lower amount or other days free is for the next months, not to
  // spend, or changing them there and back would add to what is left (#1376).
  const surplus = restarts ? 0 : beyondNeed;
  return {
    ahead: aheadCents({ bufferEnd, cadence, month, periodCents, surplus }),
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
    surplus,
  };
}
