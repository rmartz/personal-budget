import type { CalendarDay } from "@/lib/calendar-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isGoalOpen,
  type SavingsGoalPurchase,
} from "@/lib/firebase/schema/savings-goals";
import { reopenGoalAmong } from "@/lib/goal-closing";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import type { StoredUserData } from "@/lib/user-data";

/** A purchase cancelled by deleting the expense its goal closed on. */
export interface CancelledPurchase {
  amount: number;
  date: CalendarDay;
  /** Its expense's description. */
  description: string;
  /** Its expense's notes, or blank. */
  notes: string;
}

export interface GoalReopen {
  ledgerId: string;
  goalId: string;
  /** The calendar day of reopening, as `YYYY-MM-DD`. */
  reopenedAt: CalendarDay;
  /**
   * Keep the purchase the goal closed on: reopen it as if closed by hand.
   * For deleting another of its purchases, which reopens the goal but leaves
   * the closing purchase to stand.
   */
  keepClosingPurchase?: boolean;
}

export type GoalReopenResult =
  | { ok: true; data: StoredUserData; cancelled?: CancelledPurchase }
  | { ok: false };

/**
 * The purchase `goal` closed on, recorded with "Record and close goal"
 * (`closedByPurchase`). `undefined` for a goal closed by hand, or open.
 */
export function closingPurchaseOf(
  goal: Pick<BudgetLedgerSavingsGoal, "closedByPurchase" | "purchases">,
): SavingsGoalPurchase | undefined {
  return goal.purchases.find((p) => p.id === goal.closedByPurchase);
}

/** The expense stored as `transactionId`, if the app can read it. */
function storedExpense(
  data: StoredUserData,
  ledgerId: string,
  transactionId: string | undefined,
) {
  const entry =
    transactionId === undefined
      ? undefined
      : data.budgetLedgerTransactions?.[ledgerId]?.[transactionId];
  if (transactionId === undefined || entry === undefined) return undefined;
  return readOrReport(transactionId, () =>
    firebaseToBudgetLedgerTransaction(transactionId, ledgerId, entry),
  );
}

/**
 * The ledger's goals with `undone`, a goal whose closing is undone, back
 * among the open goals at the priority it had when it closed, and the open
 * goals from there on moved down one. Its closed days are dropped: it
 * records no closed period for them.
 */
function undoClosing(
  goals: BudgetLedgerSavingsGoal[],
  undone: BudgetLedgerSavingsGoal,
): BudgetLedgerSavingsGoal[] {
  const open = goals
    .filter((g) => g.id !== undone.id && isGoalOpen(g))
    .sort((a, b) => a.priority - b.priority);
  const at = Math.min(Math.max(undone.priority - 1, 0), open.length);
  return [
    ...goals.filter((g) => g.id !== undone.id && !isGoalOpen(g)),
    ...[...open.slice(0, at), undone, ...open.slice(at)].map((g, index) => ({
      ...g,
      priority: index + 1,
    })),
  ];
}

/**
 * Reopens a closed goal while one of its purchases is deleted from the
 * ledger (`deleteTransactionCancellingPurchase`), all in one rewrite of the
 * user's data. Reopening from the goal's page keeps every purchase
 * (`reopenGoal`) and doesn't come here. When the purchase being deleted is
 * the one the goal closed on (`closedByPurchase`), it is cancelled here: the
 * purchase and its ledger expense are removed, and any earlier purchases
 * stay. Its closing came from that purchase
 * (`purchaseClosingDay`), so it goes too: no closed period is recorded, and
 * the goal goes back to the priority it closed with (`undoClosing`). The
 * ledger then replays as if the purchase had never been made, as when any
 * past transaction is deleted, with one limit: the other goals' closing up
 * of priorities, recorded the day the purchase was, stays until
 * `reopenedAt`, so in between the goal shares its rank with the goal that
 * took its place (#831). Recording the purchase again on its old day
 * restores everything. A goal with nothing to cancel reopens from
 * `reopenedAt`, last among the open goals, its closed days kept as a closed
 * period.
 *
 * @returns The data to store and the cancelled purchase's details, or
 *   `ok: false` when the goal is missing, deleted or already open.
 */
export function reopenGoalCancellingPurchase(
  data: StoredUserData,
  reopen: GoalReopen,
): GoalReopenResult {
  const { ledgerId, goalId, reopenedAt } = reopen;
  let cancelledPurchase: SavingsGoalPurchase | undefined;
  const goals = rewriteLedgerGoals(
    data.budgetLedgerSavingsGoals?.[ledgerId] ?? {},
    ledgerId,
    (current) => {
      const goal = current.find((g) => g.id === goalId);
      if (goal === undefined) return undefined;
      const reopened = reopenGoalAmong(current, goalId, reopenedAt);
      if (reopened === undefined) return undefined;
      cancelledPurchase =
        reopen.keepClosingPurchase === true
          ? undefined
          : closingPurchaseOf(goal);
      const cancelled = cancelledPurchase;
      if (cancelled === undefined) return reopened;
      return undoClosing(current, {
        ...goal,
        closedAt: undefined,
        closedByPurchase: undefined,
        purchases: goal.purchases.filter((p) => p.id !== cancelled.id),
      });
    },
    reopenedAt,
  );
  if (goals === undefined) return { ok: false };

  const withGoals: StoredUserData = {
    ...data,
    budgetLedgerSavingsGoals: {
      ...data.budgetLedgerSavingsGoals,
      // Goals the app can't read stay as stored, so this holds only what
      // `StoredGoalsByLedger` already assumes of what is stored.
      [ledgerId]: goals as StoredGoalsByLedger[string],
    },
  };
  if (cancelledPurchase === undefined) return { ok: true, data: withGoals };

  const { transactionId } = cancelledPurchase;
  const expense = storedExpense(data, ledgerId, transactionId);
  const ledgerTransactions = Object.fromEntries(
    Object.entries(data.budgetLedgerTransactions?.[ledgerId] ?? {}).filter(
      ([id]) => id !== transactionId,
    ),
  );
  return {
    ok: true,
    data: {
      ...withGoals,
      budgetLedgerTransactions: {
        ...data.budgetLedgerTransactions,
        [ledgerId]: ledgerTransactions,
      },
    },
    // The expense is what the ledger counted, so its figures win.
    cancelled: {
      amount: expense?.amount ?? cancelledPurchase.amount,
      date: expense?.date ?? cancelledPurchase.date,
      description: expense?.description ?? "",
      notes: expense?.notes ?? "",
    },
  };
}
