"use client";

import { useMemo } from "react";

import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { postedThroughDay } from "@/lib/dates";
import { latestMoveOut } from "@/lib/earmarks/earmark-lock";
import { isBudget, splitBudgets } from "@/lib/firebase/schema/savings-goals";
import { shownWithFunding } from "@/lib/funded-savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { availableLedgerMoney } from "@/lib/ledgers/available-money";
import { postedTransactions } from "@/lib/ledgers/scheduled";

/**
 * A ledger's goals with their funding, derived from the ledger's
 * transactions (`computeLedgerGoalFunding`), the replay's daily inflows to
 * the goals and to the budgets, which project goal ETAs together
 * (`goalDepositRate`), the money the ledger has free
 * (`availableLedgerMoney`), and the transactions themselves. Both sources
 * are kept live, so any deposit, expense or goal change re-derives every
 * goal's funding. Deleted goals take part in the replay but are left out of
 * `savingsGoals` and `budgets`. Budgets share the replay and the priority
 * order, and come apart from the goals (`splitBudgets`).
 * `earmarksFrozenThrough` is the ledger's latest move out: deposits dated
 * then or earlier keep what they are for (`latestMoveOut`, #991).
 * `hasUnreadable` says a goal or transaction in the ledger couldn't be read,
 * so the funding worked out without it may be wrong. `available` is
 * undefined until both reads are complete and clean: a replay missing a
 * record could offer money that isn't there. `records` are the goals and
 * budgets as stored, deleted ones included, for a replay of their own
 * (`budgetOpeningFreeMoney`).
 *
 * The funding counts only transactions posted by today (`postedThrough`,
 * from `postedThroughDay`): a scheduled one funds nothing until its date
 * (#1157). `posted` are those transactions, for a replay that must agree
 * with it (`budgetOpeningFreeMoney`); `transactions` are all of them,
 * scheduled ones too.
 */
export function useFundedSavingsGoals(uid: string, ledgerId: string) {
  const goals = useSavingsGoals(uid, ledgerId);
  const transactions = useTransactions(uid, ledgerId);
  const postedThrough = postedThroughDay();
  const posted = useMemo(
    () => postedTransactions(transactions.transactions, postedThrough),
    [transactions.transactions, postedThrough],
  );
  const funding = useMemo(
    () => computeLedgerGoalFunding(goals.savingsGoals, posted),
    [goals.savingsGoals, posted],
  );
  // Deleted budgets too: their spending still names them.
  const budgetIds = useMemo(
    () =>
      new Set(goals.savingsGoals.filter(isBudget).map((budget) => budget.id)),
    [goals.savingsGoals],
  );
  const earmarksFrozenThrough = useMemo(
    () => latestMoveOut(goals.savingsGoals),
    [goals.savingsGoals],
  );
  const shown = useMemo(
    () => splitBudgets(shownWithFunding(goals.savingsGoals, funding)),
    [goals.savingsGoals, funding],
  );

  const hasUnreadable = goals.hasUnreadable || transactions.hasUnreadable;
  const isLoading = goals.isLoading || transactions.isLoading;
  const error = goals.error ?? transactions.error;

  return {
    savingsGoals: shown.goals,
    budgets: shown.budgets,
    budgetIds,
    earmarksFrozenThrough,
    inflows: funding.inflows,
    budgetInflows: funding.budgetInflows,
    available:
      isLoading || error !== undefined || hasUnreadable
        ? undefined
        : availableLedgerMoney(funding),
    transactions: transactions.transactions,
    posted,
    postedThrough,
    records: goals.savingsGoals,
    hasUnreadable,
    isLoading,
    error,
  };
}
