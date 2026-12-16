import type { CalendarDay } from "@/lib/calendar-day";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isGoalDeleted,
  type SavingsGoalPurchase,
} from "@/lib/firebase/schema/savings-goals";
import { reopenGoalAmong } from "@/lib/goal-closing";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import type { StoredUserData } from "@/lib/goal-move-with-funding";

/** A purchase cancelled by reopening its goal: what is needed to record it again. */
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
}

export type GoalReopenResult =
  | { ok: true; data: StoredUserData; cancelled?: CancelledPurchase }
  | { ok: false };

/**
 * The purchase reopening `goal` cancels: a single-purchase goal's purchase,
 * the latest if it somehow has more. `undefined` for a multi-purchase goal,
 * or one with no purchases.
 */
export function purchaseCancelledOnReopen(
  goal: Pick<BudgetLedgerSavingsGoal, "kind" | "purchases">,
): SavingsGoalPurchase | undefined {
  if (goal.kind !== "single") return undefined;
  return goal.purchases.reduce<SavingsGoalPurchase | undefined>(
    (latest, purchase) =>
      latest === undefined || purchase.date >= latest.date ? purchase : latest,
    undefined,
  );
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
  try {
    return firebaseToBudgetLedgerTransaction(transactionId, ledgerId, entry);
  } catch {
    return undefined;
  }
}

/**
 * Reopens a closed goal (`reopenGoalAmong`), all in one rewrite of the
 * user's data. A single-purchase goal's purchase is cancelled with it: the
 * purchase and its ledger expense are removed, so an open single-purchase
 * goal never has a purchase. Its closing came from that purchase
 * (`purchaseClosingDay`), so it goes too: no closed period is recorded, and
 * the ledger replays as if the purchase had never been made, as when any
 * past transaction is deleted. Recording the purchase again on its old day
 * restores everything. A goal with nothing to cancel reopens from
 * `reopenedAt`, its closed days kept as a closed period.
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
      if (goal === undefined || isGoalDeleted(goal)) return undefined;
      const reopened = reopenGoalAmong(current, goalId, reopenedAt);
      if (reopened === undefined) return undefined;
      cancelledPurchase = purchaseCancelledOnReopen(goal);
      const cancelled = cancelledPurchase;
      if (cancelled === undefined) return reopened;
      return reopened.map((g) =>
        g.id === goalId
          ? {
              ...g,
              // The closing undone with its purchase leaves no closed period.
              closedPeriods: goal.closedPeriods,
              purchases: g.purchases.filter((p) => p.id !== cancelled.id),
            }
          : g,
      );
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
