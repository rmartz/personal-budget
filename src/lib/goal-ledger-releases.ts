import type { CalendarDay } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import type { LedgerEventDay } from "@/lib/goal-ledger-events";
import { goalSettingsOn, isLoweredOn } from "@/lib/goal-settings";

/**
 * Gathers what records give back as a day of the replay starts, in cents by
 * id, so that each one's is shared only once all have given theirs back
 * (#1376).
 */
export function dayReleases(funded: Map<string, number>) {
  const released = new Map<string, number>();
  return {
    /** What each gave back on `date`, in order of priority. */
    released: (
      goals: readonly BudgetLedgerSavingsGoal[],
      date: CalendarDay,
    ) => {
      const priorityOf = (id: string) => {
        const goal = goals.find((goal) => goal.id === id);
        return goal === undefined ? 0 : goalSettingsOn(goal, date).priority;
      };
      return [...released]
        .map(([givenBackBy, cents]) => ({ cents, givenBackBy }))
        .sort(
          (a, b) =>
            priorityOf(a.givenBackBy) - priorityOf(b.givenBackBy) ||
            a.givenBackBy.localeCompare(b.givenBackBy),
        );
    },
    /** Takes `cents` off `goalId`'s funding. */
    release: (goalId: string, cents: number) => {
      if (cents <= 0) return;
      funded.set(goalId, (funded.get(goalId) ?? 0) - cents);
      released.set(goalId, (released.get(goalId) ?? 0) + cents);
    },
  };
}

/** Each record holding more than `capOn` allows, with how much more. */
export function heldPastCaps(
  goals: readonly BudgetLedgerSavingsGoal[],
  funded: ReadonlyMap<string, number>,
  capOn: (goal: BudgetLedgerSavingsGoal) => number,
) {
  return goals.flatMap((goal) => {
    const excess = (funded.get(goal.id) ?? 0) - capOn(goal);
    return excess > 0 ? [{ excess, goal }] : [];
  });
}

/**
 * Spends (`spend`) a record's purchases of `day` ahead of the rest of the day
 * if its settings were lowered that day. Changes are stored without a time,
 * and money already spent is never given back, so they count as made before
 * the change (#1376). One recorded after a record was created or a goal moved
 * away that day comes in its usual place: what the change freed may already
 * have gone there. Bills don't follow this yet.
 */
export function spendingBeforeChange(
  day: LedgerEventDay,
  spend: (date: CalendarDay, goalId: string, cents: number) => void,
) {
  return (goal: BudgetLedgerSavingsGoal) => {
    if (isBill(goal) || !isLoweredOn(goal, day.date)) return;
    const isFirst = (purchase: LedgerEventDay["purchases"][number]) =>
      purchase.goalId === goal.id &&
      purchase.part === 0 &&
      purchase.isBeforeTransfers;
    const { purchases } = day;
    day.purchases = purchases.filter((purchase) => !isFirst(purchase));
    for (const purchase of purchases.filter(isFirst))
      spend(day.date, goal.id, purchase.cents);
  };
}
