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
import {
  carriedCents,
  leftCents,
  raiseOf,
  raiseStillWaiting,
} from "@/lib/budgets/period-plan-raise";
import { type CalendarDay, shiftIsoMonth } from "@/lib/dates";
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
  const collectedAhead = centsFor(
    state.forMonth,
    goalId,
    shiftIsoMonth(month, 1),
  );
  const heldBefore = heldCents(goalId, month, state);
  const bufferEnd = bufferAfter(cadence, periodCents, date);
  const changedWith = (ownCents: number) => {
    const changed = { ...before, bufferEnd, ownCents, periodCents, surplus: 0 };
    return {
      changed,
      neededCents:
        carried +
        ownBalanceCents(changed, spent) +
        periodsLeftInMonth(cadence, date) * periodCents +
        bufferEnd,
    };
  };
  // A period cut short by a month that never collected its amount stays cut.
  const whole = changedWith(
    isLower
      ? Math.max(Math.min(periodCents, before.ownCents), ownUsed)
      : Math.max(periodCents, before.ownCents),
  );
  const isCovered =
    heldBefore +
      collectedAhead -
      Math.min(collectedAhead, aheadCents(whole.changed)) >=
    whole.neededCents;
  const raise = isLower ? raiseStillWaiting(before, periodCents) : undefined;
  // Lowered while an earlier raise still waited, with nothing left to
  // collect or wait for: the period keeps only what it was given, or lowering
  // would add to it.
  const { changed, neededCents } =
    isLower && (isCovered || raise !== before.raise)
      ? changedWith(Math.max(Math.min(periodCents, ownPaid), ownUsed))
      : whole;
  const collected = centsFor(state.forMonth, goalId, month);
  if (!isLower) {
    // What a move freed doesn't pay for the raise: only a deposit does.
    const surplus = Math.max(before.surplus, heldBefore - neededCents);
    return {
      ...changed,
      ahead: aheadCents({ ...changed, surplus }),
      collects: collected + Math.max(0, neededCents + surplus - heldBefore),
      raise: raiseOf(goalId, before, state.forMonth),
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
    raise:
      raise?.unpaidAt === undefined
        ? raise
        : {
            ...raise,
            aheadAt: Math.min(
              raise.aheadAt,
              centsFor(state.forMonth, goalId, shiftIsoMonth(month, 1)),
            ),
            unpaidAt: raise.unpaidAt + collectedNow - collected,
          },
    // Only when it had spent ahead by more than it holds, so it can't give
    // the rest back: later months collect that much less instead.
    surplus: Math.max(0, held - neededCents),
  };
}
