import {
  budgetHeadroomCents,
  type CollectedCents,
} from "@/lib/budgets/budget-allowance";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { LedgerEventDay } from "@/lib/goal-ledger-events";
import {
  fundUpTo,
  type GoalBalances,
  goalRoomCents,
} from "@/lib/goal-ledger-recipients";

/**
 * Funds each deposit earmarked for a goal on `day` (`goalLinkOf`) up to the
 * goal's room (`goalRoomCents`), step 2 of `computeLedgerGoalFunding`, and
 * returns what of each part of the day's earmarks its goal couldn't take, by
 * part. An earmark has room for its goal's purchases that same day too, so a
 * gift for a goal pays what the goal spends past its target that day, which
 * unassigned money no longer covers (step 4).
 */
export function fundEarmarks(
  day: LedgerEventDay,
  goals: readonly BudgetLedgerSavingsGoal[],
  {
    funded,
    spent,
  }: { funded: Map<string, number>; spent: GoalBalances["spent"] },
  collected: CollectedCents,
): number[] {
  const spentToday = new Map(spent);
  for (const { goalId, cents } of day.purchases)
    spentToday.set(goalId, (spentToday.get(goalId) ?? 0) + cents);
  const earmarkedRest = day.netParts.map(() => 0);
  for (const { goalId, cents, part } of day.earmarks) {
    const rest = fundUpTo(funded, goals, goalId, cents, (goal) =>
      goalRoomCents(
        goal,
        day.date,
        day.closingGoalIds,
        { funded, spent: spentToday },
        budgetHeadroomCents(
          collected,
          goal,
          day.date,
          spentToday.get(goal.id) ?? 0,
        ),
      ),
    );
    earmarkedRest[part] = (earmarkedRest[part] ?? 0) + rest;
    // A Bill's allowance counts it as money it already holds.
    const held = collected.bills.held.get(goalId);
    if (held !== undefined)
      collected.bills.held.set(goalId, held + cents - rest);
  }
  return earmarkedRest;
}
