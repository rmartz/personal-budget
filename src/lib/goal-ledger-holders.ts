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

/**
 * Orders a goal's stays here by when they started. Stays from the same day go
 * by the move that started them: move ids are push keys, so they sort, as
 * plain strings, in the order the moves were made. A stay with none came
 * first.
 */
function compareStays(
  a: BudgetLedgerSavingsGoal,
  b: BudgetLedgerSavingsGoal,
): number {
  const compare = (x = "", y = "") => (x < y ? -1 : x > y ? 1 : 0);
  return (
    compare(a.createdAt, b.createdAt) ||
    compare(a.arrivalTransferId, b.arrivalTransferId)
  );
}

/**
 * The goal among `goals` that a deposit earmarked for `goalId` funds. A goal
 * that moved in or out has a record here for each stay. The deposit goes to
 * the stay that was current when it was recorded, whatever day it is dated,
 * or to the first one if it was recorded before that. So a goal that moves
 * away never leaves with funding and then claims it again on coming back,
 * and what other goals got meanwhile stays theirs. Deposit ids and move ids
 * are both push keys, so they compare in the order they were made.
 */
export function goalEarmarkedBy(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  depositId: string,
): string | undefined {
  const stays = goals
    .filter((goal) => goal.id === goalId || goal.movedGoalId === goalId)
    .sort(compareStays);
  const current = stays.findLast(
    ({ arrivalTransferId }) =>
      arrivalTransferId === undefined || arrivalTransferId < depositId,
  );
  return (current ?? stays[0])?.id;
}
