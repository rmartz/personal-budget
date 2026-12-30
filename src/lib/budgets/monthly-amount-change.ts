/**
 * A monthly Budget on the day its amount goes down, or the day one with a
 * cadence becomes monthly (#1376): it gives back what the new amount doesn't
 * need. Raising it needs nothing here, since only a deposit adds to it.
 */
import { releaseBeyondNeed } from "@/lib/budgets/amount-release";
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import { type ChangingState, heldCents } from "@/lib/budgets/period-plan";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";

/** A monthly Budget's month so far, in cents. */
interface MonthSoFar {
  /** What it spent this month. */
  spentCents: number;
  /** What earlier months left, below zero if they spent ahead. */
  carriedCents: number;
}

/**
 * What a monthly Budget has left of earlier months' money on `date`: all it
 * holds for the month but this month's own collection less its spending.
 */
export function monthCarriedCents(
  goalId: string,
  date: CalendarDay,
  spentThisMonth: number,
  state: ChangingState,
): number {
  const month = calendarDayMonth(date);
  return (
    heldCents(goalId, month, state) -
    (centsFor(state.forMonth, goalId, month) - spentThisMonth)
  );
}

/**
 * Lowers what `goalId` holds on `date` to what `monthlyCents` a month needs:
 * the rest of this month's amount, what it carried over and next month's
 * collection. Spending past the new amount that this month's collection paid
 * for stays paid for.
 */
export function releaseToMonthly(
  goalId: string,
  monthlyCents: number,
  { carriedCents, spentCents }: MonthSoFar,
  date: CalendarDay,
  state: ChangingState,
) {
  const month = calendarDayMonth(date);
  // What this month's spending, and any ahead of it, took of its collection.
  const usedFromMonth = Math.min(
    spentCents + Math.max(0, -carriedCents),
    centsFor(state.forMonth, goalId, month),
  );
  const neededCents =
    Math.max(monthlyCents, usedFromMonth) - spentCents + carriedCents;
  const held = releaseBeyondNeed(
    goalId,
    month,
    { neededAheadCents: monthlyCents, neededCents },
    state,
  );
  // What it counts as collected leaves the month short only of what it
  // still needs, and never less than its spending took.
  replaceCents(
    state.forMonth,
    goalId,
    month,
    Math.max(monthlyCents - Math.max(0, neededCents - held), usedFromMonth),
  );
}
