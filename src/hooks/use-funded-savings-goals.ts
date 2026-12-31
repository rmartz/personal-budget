"use client";

import { useMemo, useState } from "react";

import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { calendarDayMonth } from "@/lib/dates";
import { latestMoveOut } from "@/lib/earmarks/earmark-lock";
import { isBudget, splitBudgets } from "@/lib/firebase/schema/savings-goals";
import { shownWithFunding } from "@/lib/funded-savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { ledgerGoalEtas } from "@/lib/ledger-goal-etas";
import { availableLedgerMoney } from "@/lib/ledgers/available-money";
import { splitScheduled } from "@/lib/ledgers/scheduled";

/**
 * A ledger's goals with their funding, derived from the ledger's
 * transactions (`computeLedgerGoalFunding`, through the month of the day
 * transactions have posted by), the replay's daily inflows to
 * the goals and to the budgets, which project goal ETAs together
 * (`goalDepositRate`), each goal's funding history (`history`), the money
 * the ledger has free (`availableLedgerMoney`), and the transactions themselves, split into
 * `posted` and `scheduled`. Both sources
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
 * The funding counts only the transactions dated by the browser's today
 * (`postedThrough`, from `usePostedThroughDay`): a scheduled one funds
 * nothing until its date (#1157). `posted` are those transactions, for a
 * replay that must agree with it (`budgetOpeningFreeMoney`); `scheduled` are
 * the ones dated later. A list of every transaction takes both.
 *
 * `goalEtas` holds each open goal's expected funding date, as its page works
 * it out (`ledgerGoalEtas`, #1067).
 */
export function useFundedSavingsGoals(uid: string, ledgerId: string) {
  const goals = useSavingsGoals(uid, ledgerId);
  const transactions = useTransactions(uid, ledgerId);
  const postedThrough = usePostedThroughDay();
  const { posted, scheduled } = useMemo(
    () => splitScheduled(transactions.transactions, postedThrough),
    [transactions.transactions, postedThrough],
  );
  const funding = useMemo(
    () =>
      computeLedgerGoalFunding(
        goals.savingsGoals,
        posted,
        undefined,
        calendarDayMonth(postedThrough),
        postedThrough,
      ),
    [goals.savingsGoals, posted, postedThrough],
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

  // The moment the ETAs stand for, as a goal's page takes it on load.
  const [referenceDate] = useState(() => new Date());
  const goalEtas = useMemo(
    () =>
      ledgerGoalEtas({
        budgetInflows: funding.budgetInflows,
        budgets: shown.budgets,
        inflows: funding.inflows,
        ledgerGoals: shown.goals,
        referenceDate,
      }),
    [funding, shown, referenceDate],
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
    history: funding.history,
    budgetInflows: funding.budgetInflows,
    goalEtas,
    available:
      isLoading || error !== undefined || hasUnreadable
        ? undefined
        : availableLedgerMoney(funding),
    posted,
    scheduled,
    postedThrough,
    records: goals.savingsGoals,
    hasUnreadable,
    isLoading,
    error,
  };
}
