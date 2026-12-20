import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * The goal among `goals` that a transaction naming `goalId` on `date` belongs
 * to, if any. A goal that moved here later doesn't own a transfer from before
 * it arrived; a goal that moved away left a record (`movedGoalId`) that owns
 * this ledger's transactions from while it was here. With `unclaimed`, only
 * a record that claims no transfer in (`arrivalTransferId`) qualifies.
 */
export function goalHolding(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  date: CalendarDay,
  { fromCreation, unclaimed }: { fromCreation: boolean; unclaimed: boolean },
): string | undefined {
  const qualifies = (candidate: BudgetLedgerSavingsGoal) =>
    !unclaimed || candidate.arrivalTransferId === undefined;
  const goal = goals.find((candidate) => candidate.id === goalId);
  if (
    goal !== undefined &&
    qualifies(goal) &&
    (!fromCreation || goal.createdAt === undefined || goal.createdAt <= date)
  )
    return goal.id;
  return goals.find(
    (candidate) =>
      candidate.movedGoalId === goalId &&
      qualifies(candidate) &&
      (candidate.createdAt === undefined || candidate.createdAt <= date) &&
      (candidate.deletedAt === undefined || date <= candidate.deletedAt),
  )?.id;
}

/**
 * The goal among `goals` that a transfer in naming `goalId` on `date`
 * brought here: the record that claims it (`arrivalTransferId`), so a goal
 * that moves away and back on one day takes each transfer in once. A
 * transfer no record claims, from before records claimed theirs, goes by
 * `goalHolding` among the records that claim none.
 */
export function goalArrivingWith(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  date: CalendarDay,
  transferId: string,
): string | undefined {
  const claimant = goals.find(
    (candidate) =>
      candidate.arrivalTransferId === transferId &&
      (candidate.id === goalId || candidate.movedGoalId === goalId),
  );
  return (
    claimant?.id ??
    goalHolding(goals, goalId, date, { fromCreation: true, unclaimed: true })
  );
}
