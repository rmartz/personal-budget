/**
 * A Budget's period plan (`period-plan.ts`) on the day its amount changes
 * while it repeats on the same days (#1376): a lower amount gives back what it
 * no longer needs, and a higher one waits for a deposit.
 */
import { releaseBeyondNeed } from "@/lib/budgets/amount-release";
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import {
  aheadCents,
  bufferAfter,
  type ChangingState,
  heldCents,
  ownBalanceCents,
  type PeriodPlan,
} from "@/lib/budgets/period-plan";
import { carriedCents, leftCents } from "@/lib/budgets/period-plan-raise";
import type { CalendarDay } from "@/lib/dates";
import { periodsLeftInMonth } from "@/lib/schedule";

/**
 * `before` with the amount `periodCents` from `date` on. The current period
 * gets its new amount less what it spent, and keeps what earlier periods left
 * or spent ahead. Spending past a lower amount that the earlier one paid for
 * stays paid for (`ownCents`), so it is never spent ahead.
 */
export function withAmount(
  goalId: string,
  before: PeriodPlan,
  periodCents: number,
  date: CalendarDay,
  state: ChangingState,
): PeriodPlan {
  const { cadence, month } = before;
  const isLower = periodCents < before.periodCents;
  const spent = state.balances.spent.get(goalId) ?? 0;
  const spentInPeriod =
    before.periodStart === undefined ? 0 : spent - before.spentBefore;
  const carried = carriedCents(goalId, before, date, state);
  // What it was given for this period, and what of that its spending in the
  // period and ahead of it took.
  const ownPaid =
    leftCents(goalId, before, date, state) - carried + spentInPeriod;
  const ownUsed = Math.min(ownPaid, spentInPeriod + Math.max(0, -carried));
  const ownCents = Math.max(periodCents, isLower ? ownUsed : before.ownCents);
  const bufferEnd = bufferAfter(cadence, periodCents, date);
  const changed = { ...before, bufferEnd, ownCents, periodCents, surplus: 0 };
  const neededCents =
    carried +
    ownBalanceCents(changed, spent) +
    periodsLeftInMonth(cadence, date) * periodCents +
    bufferEnd;
  const collected = centsFor(state.forMonth, goalId, month);
  const heldBefore = heldCents(goalId, month, state);
  if (!isLower) {
    const surplus = Math.max(0, heldBefore - neededCents);
    return {
      ...changed,
      ahead: aheadCents({ ...changed, surplus }),
      collects: collected + Math.max(0, neededCents - heldBefore),
      raisedFrom: before,
      surplus,
    };
  }
  const ahead = aheadCents(changed);
  const held = releaseBeyondNeed(
    goalId,
    month,
    { neededAheadCents: ahead, neededCents },
    state,
  );
  const collectedNow = Math.max(0, collected + held - heldBefore);
  replaceCents(state.forMonth, goalId, month, collectedNow);
  return {
    ...changed,
    ahead,
    collects: collectedNow + Math.max(0, neededCents - held),
    // An earlier raise the month is still short of keeps waiting.
    raisedFrom: before.raisedFrom,
    // Only when it had spent ahead by more than it holds, so it can't give
    // the rest back: later months collect that much less instead.
    surplus: Math.max(0, held - neededCents),
  };
}
