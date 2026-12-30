/**
 * What a Budget gives back when its amount goes down (#1376): everything it
 * holds beyond what the new amount needs (docs/schedule.md, "Changing an
 * amount"). Shared by Budgets with a cadence and monthly ones.
 */
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import { type ChangingState, heldCents } from "@/lib/budgets/period-plan";
import { shiftIsoMonth } from "@/lib/dates";

/** What a Budget holds and needs on the day it changes, in cents. */
export interface HoldingAndNeed {
  /** All it holds unspent, with what it collected for next month. */
  heldCents: number;
  /** The part of `heldCents` it collected for next month. */
  collectedAheadCents: number;
  /** What it keeps for this month, with what it carried over. */
  neededCents: number;
  /** What it collects for next month. */
  neededAheadCents: number;
}

/** How a Budget stands once it gave back what it doesn't need, in cents. */
export interface Release {
  releasedCents: number;
  /** What it still holds for next month. */
  collectedAheadCents: number;
}

/**
 * Releases what `holding` has beyond its need, never more than it holds. One
 * that had spent ahead by more than it holds keeps the rest of next month's
 * collection, so giving money back never clears what it spent ahead.
 */
export function releaseExcess({
  collectedAheadCents,
  heldCents,
  neededAheadCents,
  neededCents,
}: HoldingAndNeed): Release {
  const ahead = Math.min(collectedAheadCents, neededAheadCents);
  const releasedCents = Math.max(
    0,
    Math.min(heldCents, heldCents - neededCents - ahead),
  );
  return {
    collectedAheadCents: Math.min(
      collectedAheadCents,
      Math.max(ahead, heldCents - releasedCents - neededCents),
    ),
    releasedCents,
  };
}

/**
 * Takes what `goalId` no longer needs in `month` out of the replay, and
 * returns what it still holds for the month, in cents.
 */
export function releaseBeyondNeed(
  goalId: string,
  month: string,
  need: Pick<HoldingAndNeed, "neededAheadCents" | "neededCents">,
  state: ChangingState,
): number {
  const nextMonth = shiftIsoMonth(month, 1);
  const collectedAhead = centsFor(state.forMonth, goalId, nextMonth);
  const { collectedAheadCents, releasedCents } = releaseExcess({
    ...need,
    collectedAheadCents: collectedAhead,
    heldCents: heldCents(goalId, month, state) + collectedAhead,
  });
  state.release(goalId, releasedCents);
  replaceCents(state.forMonth, goalId, nextMonth, collectedAheadCents);
  return heldCents(goalId, month, state);
}
