import type { CalendarDay } from "@/lib/calendar-day";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { StoredGoalsByLedger } from "@/lib/goal-move";
import {
  purchaseCancelledOnReopen,
  reopenGoalCancellingPurchase,
} from "@/lib/goal-reopen";
import type { StoredUserData } from "@/lib/user-data";

export interface TransactionDelete {
  ledgerId: string;
  transactionId: string;
  /** The calendar day of the delete, as `YYYY-MM-DD`. */
  deletedOn: CalendarDay;
}

/**
 * The goal whose reopening would cancel the purchase `transactionId`
 * records (`purchaseCancelledOnReopen`), if the app can read it. A
 * single-purchase goal closes on its purchase and only while open, so a
 * closed one closed on that purchase (`purchaseClosingDay`).
 */
function goalCancelledWith(
  goals: StoredGoalsByLedger[string],
  ledgerId: string,
  transactionId: string,
): string | undefined {
  return Object.entries(goals ?? {}).find(([goalId, entry]) => {
    try {
      const goal = firebaseToBudgetLedgerSavingsGoal(goalId, ledgerId, entry);
      return purchaseCancelledOnReopen(goal)?.transactionId === transactionId;
    } catch {
      return false;
    }
  })?.[0];
}

/** The ledger's goals, as stored, without any purchase `transactionId` records. */
function withoutPurchasesOf(
  goals: StoredGoalsByLedger[string],
  transactionId: string,
): StoredGoalsByLedger[string] {
  return Object.fromEntries(
    Object.entries(goals ?? {}).map(([goalId, goal]) => {
      const purchases = Object.entries(goal.purchases ?? {});
      const kept = purchases.filter(
        ([, purchase]) => purchase.transactionId !== transactionId,
      );
      return [
        goalId,
        kept.length === purchases.length
          ? goal
          : { ...goal, purchases: Object.fromEntries(kept) },
      ];
    }),
  );
}

/**
 * Deletes a ledger transaction with any goal purchase it records. When it is
 * the purchase a closed single-purchase goal closed on, the goal is reopened
 * as reopening it would (`reopenGoalCancellingPurchase`): its closing goes
 * with the purchase, so deleting the expense and reopening the goal leave the
 * same history. Goals the app can't read are left as stored.
 */
export function deleteTransactionCancellingPurchase(
  data: StoredUserData,
  del: TransactionDelete,
): StoredUserData {
  const { ledgerId, transactionId, deletedOn } = del;
  const goalId = goalCancelledWith(
    data.budgetLedgerSavingsGoals?.[ledgerId],
    ledgerId,
    transactionId,
  );
  const reopened =
    goalId === undefined
      ? undefined
      : reopenGoalCancellingPurchase(data, {
          ledgerId,
          goalId,
          reopenedAt: deletedOn,
        });
  const base = reopened?.ok === true ? reopened.data : data;

  return {
    ...base,
    budgetLedgerSavingsGoals: {
      ...base.budgetLedgerSavingsGoals,
      [ledgerId]: withoutPurchasesOf(
        base.budgetLedgerSavingsGoals?.[ledgerId],
        transactionId,
      ),
    },
    budgetLedgerTransactions: {
      ...base.budgetLedgerTransactions,
      [ledgerId]: Object.fromEntries(
        Object.entries(base.budgetLedgerTransactions?.[ledgerId] ?? {}).filter(
          ([id]) => id !== transactionId,
        ),
      ),
    },
  };
}
