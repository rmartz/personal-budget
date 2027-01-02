/**
 * How the ledger replay splits money that flows on (`computeLedgerGoalFunding`,
 * step 3), whether a deposit brought it or a record gave it back.
 */
import { type ReflowRecipient, reflowToLedgerGoals } from "@/lib/goal-reflow";

/** Who shares money coming to the ledger, and where it is from. */
export interface MoneySource {
  /**
   * The day's deposits, which the goal-ETA rate counts. Money a record gives
   * back is shared the same way but is no income (#1376).
   */
  fromDeposits?: boolean;
  /** The record that gave it back, which takes none of it (#1376). */
  givenBackBy?: string;
  /** The goals closing that day that still share it. */
  closingToday: readonly string[];
  /** The records created later that day, which take none of it (#1039). */
  notYetCreated?: readonly string[];
}

/**
 * The largest whole number of `available` cents that can flow on and still
 * keep the overspending covered, that is, while `slackOf` them is zero or
 * more: all of it when nothing would stay overspent, as on most days.
 */
export function mostFlowing(
  available: number,
  slackOf: (cents: number) => number,
): number {
  let low = slackOf(available) >= 0 ? available : 0;
  let high = available;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (slackOf(mid) >= 0) low = mid;
    else high = mid - 1;
  }
  return low;
}

/** The cents of every record together. */
export function totalCents(byId: Record<string, number>): number {
  return Object.values(byId).reduce((sum, cents) => sum + cents, 0);
}

/**
 * How the goals share `flowing` cents once budgets collected `takenCents` of
 * them: each goal's share, how much was given out in all, and how much of it
 * repaid what goals had overspent (`owed`).
 */
export function goalShares(
  recipients: ReflowRecipient[],
  flowing: number,
  takenCents: number,
  owed: (goalId: string) => number,
) {
  const shares = reflowToLedgerGoals(recipients, flowing - takenCents);
  const repaid = Object.entries(shares).reduce(
    (sum, [id, share]) => sum + Math.min(share, owed(id)),
    0,
  );
  return { given: takenCents + totalCents(shares), repaid, shares };
}
