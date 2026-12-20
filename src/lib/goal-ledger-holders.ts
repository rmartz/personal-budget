import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { isGoalTransferIn } from "@/lib/ledgers/goal-purchase";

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
  transferId: string | undefined,
): string | undefined {
  const claimant = goals.find(
    (candidate) =>
      transferId !== undefined &&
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
 * that moved in or out has a record here for each stay: the deposit goes to
 * the stay its date falls in, or else to the next one to start, so a deposit
 * from before its goal was created still funds it. After the last stay ended,
 * no goal here owns it.
 *
 * When a goal moves away and back on one day, two stays share that day. The
 * deposit goes to the latest one whose transfer in was recorded before it:
 * funding the goal had when it left already came back with that transfer.
 */
export function goalEarmarkedOn(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  deposit: Pick<BudgetLedgerTransaction, "createdAt" | "date">,
  transactions: BudgetLedgerTransaction[],
): string | undefined {
  const stays = goals
    .filter((goal) => goal.id === goalId || goal.movedGoalId === goalId)
    .sort(compareStays);
  const current = stays.filter(
    (stay) =>
      (stay.createdAt === undefined || stay.createdAt <= deposit.date) &&
      (stay.deletedAt === undefined || deposit.date <= stay.deletedAt),
  );
  const arrivedBefore = current.findLast((stay) => {
    const arrival = transactions.find(
      (tx) =>
        isGoalTransferIn(tx) &&
        tx.transferId === stay.arrivalTransferId &&
        tx.goalId === goalId,
    );
    return arrival === undefined || arrival.createdAt <= deposit.createdAt;
  });
  const next = stays.find(
    (stay) => stay.createdAt !== undefined && deposit.date < stay.createdAt,
  );
  return (arrivedBefore ?? current[0] ?? next)?.id;
}
