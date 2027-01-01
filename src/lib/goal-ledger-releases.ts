import { paymentChangeDays } from "@/lib/budgets/payment-changes";
import type { CalendarDay } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import type { LedgerEventDay } from "@/lib/goal-ledger-events";
import {
  goalSettingsOn,
  isLoweredOn,
  mayGiveBackOn,
  paymentsLoweredBy,
} from "@/lib/goal-settings";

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
 * The goals with a lower target, bills that cost less, with a payment that does
 * or that repeat another way, and budgets that repeat another way, from `date`
 * (`mayGiveBackOn`).
 */
export function loweredGoals(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
): BudgetLedgerSavingsGoal[] {
  return goals.filter((goal) => mayGiveBackOn(goal, date));
}

/**
 * The Bills to settle anew on `date` (`settleBillChange`), each with the most
 * it may give back, in cents: any amount once the Bill itself is lowered, and
 * what the change saves when only its payments changed (#1404).
 */
export function changedBills(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
): { goal: BudgetLedgerSavingsGoal; mostCents: number }[] {
  return goals
    .filter(isBill)
    .flatMap((goal) =>
      isLoweredOn(goal, date)
        ? [{ goal, mostCents: Infinity }]
        : goal.createdAt !== date && paymentChangeDays(goal).includes(date)
          ? [{ goal, mostCents: paymentsLoweredBy(goal, date) }]
          : [],
    );
}

/**
 * Takes out of `day`, and returns, what a record lowered that day spent
 * before the change. Changes are stored without a time, and money already
 * spent is never given back, so that is all it spent that day (#1376), except
 * what was recorded after a record was created or a goal moved away: what the
 * change freed may already have gone there.
 */
export function takeSpendingBeforeChange(day: LedgerEventDay, goalId: string) {
  const isBefore = (purchase: LedgerEventDay["purchases"][number]) =>
    purchase.goalId === goalId &&
    purchase.part === 0 &&
    purchase.isBeforeTransfers;
  const taken = day.purchases.filter(isBefore);
  day.purchases = day.purchases.filter((purchase) => !isBefore(purchase));
  return taken;
}
