import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { type ReflowRecipient, reflowToLedgerGoals } from "@/lib/goal-reflow";
import { goalSettingsOn } from "@/lib/goal-settings";

/** Where money coming to the goals is from, if budgets collect from it. */
export interface MoneySource {
  /** The day's deposits, which the goal-ETA rate counts. */
  fromDeposits?: boolean;
  /** The records whose lower amount gave it back (#1376). */
  givenBackBy?: readonly string[];
}

/**
 * Whether what `goal` holds past its cap on `date` is there because its
 * target or carryover cap went down that day (#1376): Budgets and Bills then
 * share it too. What passes a carryover cap as a month or period begins goes
 * only to the goals.
 */
export function isExcessShared(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): boolean {
  const before = goal.priorSettings?.[date];
  if (before === undefined) return false;
  const { targetAmount } = goalSettingsOn(goal, date);
  return (
    targetAmount !== undefined &&
    targetAmount < (before.targetAmount ?? Infinity)
  );
}

/**
 * Gathers what records give back on one day of the replay, so that it is
 * shared once, after all of them have. `keep` is told what each has left of
 * its funding, in cents, and sets it.
 */
export function dayReleases(
  funded: ReadonlyMap<string, number>,
  keep: (goalId: string, cents: number) => void,
) {
  const ids: string[] = [];
  let cents = 0;
  return {
    /** Takes `amount` cents off `goalId`'s funding. */
    release: (goalId: string, amount: number) => {
      if (amount <= 0) return;
      keep(goalId, (funded.get(goalId) ?? 0) - amount);
      cents += amount;
      ids.push(goalId);
    },
    /** All that was given back, and the records that gave it. */
    total: () => ({ cents, ids }),
  };
}

/**
 * Each record holding more than `capOn` allows, one at a time in order, with
 * how much more. What one gives back can't put another past its cap.
 */
export function* heldPastCaps(
  goals: readonly BudgetLedgerSavingsGoal[],
  funded: ReadonlyMap<string, number>,
  capOn: (goal: BudgetLedgerSavingsGoal) => number,
) {
  for (const goal of goals) {
    const excess = (funded.get(goal.id) ?? 0) - capOn(goal);
    if (excess > 0) yield { excess, goal };
  }
}

/**
 * The largest whole number of `available` cents that can flow on and still
 * keep the overspending covered, when `slackOf` it is zero or more: all of it
 * when nothing would stay overspent, as on most days.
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
