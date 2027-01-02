import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth, formatIsoTimestamp } from "@/lib/dates";
import {
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
  type FirebaseBudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
  type NewBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  parseCollection,
  readCollection,
} from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToBudgetLedgerSavingsGoal,
  isGoalNotBudget,
} from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { goalEarmarkedOn } from "@/lib/goal-ledger-holders";
import {
  type GoalMove,
  type GoalMoveRefusal as GoalRecordMoveRefusal,
  moveGoal,
} from "@/lib/goal-move";
import { GOAL_MOVE_COPY } from "@/lib/goal-move-with-funding.copy";
import { computeGoalProgress } from "@/lib/goal-progress";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { orderKeyAtEndOfDay } from "@/lib/ledgers/transaction-order";
import type {
  StoredTransactionsByLedger,
  StoredUserData,
} from "@/lib/user-data";

export interface GoalMoveWithFunding extends Omit<GoalMove, "movedAtTime"> {
  /** Pre-generated keys for the transfer out and in. */
  transferOutId: string;
  transferInId: string;
  /**
   * When the transfer is recorded (its `createdAt`), and when the goal
   * arrives (its `createdAtTime`).
   */
  now: Date;
}

/**
 * Why a goal can't move. `unreadable-ledger`: a goal or transaction in its old
 * ledger can't be read.
 */
export type GoalMoveRefusal = GoalRecordMoveRefusal | "unreadable-ledger";

export type GoalMoveWithFundingResult =
  { ok: true; data: StoredUserData } | { ok: false; reason: GoalMoveRefusal };

/**
 * A goal's unspent funding in its old ledger at the end of the move day:
 * the ledger replayed through `movedAt`, so a deposit dated later, which the
 * ledger hasn't received yet, never travels with the goal. `undefined` when a
 * goal or transaction in that ledger can't be read: the amount is stored for
 * good, so it is never worked out without one.
 */
function fundingToMove(
  data: StoredUserData,
  move: GoalMove,
): number | undefined {
  const goalsRead = readCollection(
    `budgetLedgerSavingsGoals/${move.fromLedgerId}`,
    data.budgetLedgerSavingsGoals?.[move.fromLedgerId],
    (id, entry) =>
      firebaseToBudgetLedgerSavingsGoal(id, move.fromLedgerId, entry),
  );
  const transactionsRead = readCollection(
    `budgetLedgerTransactions/${move.fromLedgerId}`,
    data.budgetLedgerTransactions?.[move.fromLedgerId],
    (id, entry) =>
      firebaseToBudgetLedgerTransaction(id, move.fromLedgerId, entry),
  );
  if (goalsRead.hasUnreadable || transactionsRead.hasUnreadable) {
    return undefined;
  }
  const goals = goalsRead.records;
  // Only a goal moves; a budget never does.
  const goal = goals.filter(isGoalNotBudget).find((g) => g.id === move.goalId);
  if (goal === undefined) return 0;
  const transactions = transactionsRead.records.filter(
    (tx) => tx.date <= move.movedAt,
  );
  // Through the move day, not the last transaction's: a budget's money past its
  // cap is shared among the other records when its next month or period
  // starts, as the page shows, though nothing is recorded that day.
  const { funded, owed } = computeLedgerGoalFunding(
    goals,
    transactions,
    undefined,
    calendarDayMonth(move.movedAt),
    move.movedAt,
  );
  return computeGoalProgress({
    ...goal,
    fundedAmount: funded[goal.id] ?? 0,
    owedAmount: owed[goal.id] ?? 0,
  }).fundedAvailable;
}

/** `record`, stored after the rest of `date` in its ledger. */
function storedAtEndOfDay(
  ledger: Record<string, unknown>,
  ledgerId: string,
  record: NewBudgetLedgerTransaction & { date: CalendarDay },
  now: Date,
): FirebaseBudgetLedgerTransaction {
  const existing = parseCollection(
    `budgetLedgerTransactions/${ledgerId}`,
    ledger,
    (id, entry) => firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
  );
  return budgetLedgerTransactionToFirebase({
    ...record,
    createdAt: now,
    order: orderKeyAtEndOfDay(existing, record.date),
  });
}

/**
 * The stored transactions with the goal's earmarks dated through the move day
 * pointed at the record each one funds, so a goal that comes back never
 * claims them again. One that funds an earlier stay's record
 * (`goalEarmarkedOn`) keeps it. The rest go to `tombstoneId`: in the ledger
 * the goal leaves, the record it leaves behind, whose funding the transfer
 * out takes; in the ledger it joins, which it may have left before, an id no
 * record there has (it names the record left in the other ledger), so deposits that were shared while it was away stay shared.
 * Later-dated earmarks haven't arrived yet, so they keep naming the goal and
 * fund it if it is here on their day.
 */
function withEarmarksSettled(
  data: StoredUserData,
  move: GoalMove,
): StoredTransactionsByLedger {
  const transactions = data.budgetLedgerTransactions ?? {};
  const next = { ...transactions };
  for (const ledgerId of [move.fromLedgerId, move.toLedgerId]) {
    const ledger = transactions[ledgerId];
    if (ledger === undefined) continue;
    const goals = parseCollection(
      `budgetLedgerSavingsGoals/${ledgerId}`,
      data.budgetLedgerSavingsGoals?.[ledgerId],
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
    );
    const settledId = (date: CalendarDay) => {
      const funded = goalEarmarkedOn(goals, move.goalId, date);
      return funded === move.goalId ? move.tombstoneId : funded;
    };
    const settled = parseCollection(
      `budgetLedgerTransactions/${ledgerId}`,
      ledger,
      (id, entry) => firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
    ).filter(
      (tx) =>
        goalLinkOf(tx)?.kind === "earmark" &&
        tx.goalId === move.goalId &&
        tx.date <= move.movedAt,
    );
    next[ledgerId] = {
      ...ledger,
      ...Object.fromEntries(
        settled.map(({ id, date }) => [
          id,
          Object.assign({}, ledger[id], { goalId: settledId(date) }),
        ]),
      ),
    };
  }
  return next;
}

/**
 * Moves a goal to another ledger (`moveGoal`) and carries its unspent funding
 * with it, all in one rewrite of the user's data, so a move never lands
 * without its funding or the other way round. The funding leaves the old
 * ledger as an expense against the goal's old-ledger record and arrives in
 * the new one as a deposit for the goal, both dated `movedAt` and sharing a
 * `transferId` (`isGoalTransfer`). The amount is the goal's funding at the end
 * of the move day, fixed from then on, so the move is refused while that can't
 * be worked out. Deposits earmarked for the goal stay with the ledger they are
 * in (`withEarmarksSettled`).
 */
export function moveGoalWithFunding(
  data: StoredUserData,
  move: GoalMoveWithFunding,
): GoalMoveWithFundingResult {
  // The goal arrives when its transfer in is recorded (#1039).
  const goalMove = { ...move, movedAtTime: formatIsoTimestamp(move.now) };
  const moved = moveGoal(data.budgetLedgerSavingsGoals ?? {}, goalMove);
  if (!moved.ok) return moved;
  const amount = fundingToMove(data, goalMove);
  if (amount === undefined) {
    return { ok: false, reason: "unreadable-ledger" };
  }
  const transactions = withEarmarksSettled(data, goalMove);
  if (amount <= 0) {
    return {
      ok: true,
      data: {
        ...data,
        budgetLedgerSavingsGoals: moved.goals,
        budgetLedgerTransactions: transactions,
      },
    };
  }

  const fromLedger = transactions[move.fromLedgerId] ?? {};
  const toLedger = transactions[move.toLedgerId] ?? {};
  const transfer = {
    amount,
    date: move.movedAt,
    transferId: move.tombstoneId,
  };
  return {
    ok: true,
    data: {
      ...data,
      budgetLedgerSavingsGoals: moved.goals,
      budgetLedgerTransactions: {
        ...transactions,
        [move.fromLedgerId]: {
          ...fromLedger,
          [move.transferOutId]: storedAtEndOfDay(
            fromLedger,
            move.fromLedgerId,
            {
              ...transfer,
              type: BudgetLedgerTransactionType.Expense,
              description: GOAL_MOVE_COPY.transferOut(move.name),
              goalId: move.tombstoneId,
            },
            move.now,
          ),
        },
        [move.toLedgerId]: {
          ...toLedger,
          [move.transferInId]: storedAtEndOfDay(
            toLedger,
            move.toLedgerId,
            {
              ...transfer,
              type: BudgetLedgerTransactionType.Deposit,
              description: GOAL_MOVE_COPY.transferIn(move.name),
              goalId: move.goalId,
            },
            move.now,
          ),
        },
      },
    },
  };
}
