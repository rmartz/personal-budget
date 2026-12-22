"use client";

import type { DashboardCardStatus } from "@/components/dashboard/DashboardCard";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { useAllFundedSavingsGoals } from "@/hooks/use-all-funded-savings-goals";
import { useAllTransactions } from "@/hooks/use-all-transactions";
import { useAnnuities } from "@/hooks/use-annuities";
import { useAuth } from "@/hooks/use-auth";
import { useInvestmentsSummary } from "@/hooks/use-investments-summary";
import { useLedgers } from "@/hooks/use-ledgers";
import { useMonthStanding } from "@/hooks/use-month-standing";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useReconciliationExpenses } from "@/hooks/use-reconciliation-expenses";
import { calendarDayMonth, todayCalendarDay } from "@/lib/calendar-day";
import { postedTransactions } from "@/lib/ledgers/scheduled";

function cardStatus(
  isLoading: boolean,
  hasError: boolean,
): DashboardCardStatus {
  return hasError ? "error" : isLoading ? "loading" : "ready";
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const accounts = useReconciliationAccounts(uid);
  const annuities = useAnnuities(uid);
  const expenses = useReconciliationExpenses(uid);
  const goals = useAllFundedSavingsGoals(uid);
  const investments = useInvestmentsSummary(uid);
  const ledgers = useLedgers(uid);
  const month = useMonthStanding(uid);
  const transactions = useAllTransactions(uid);
  const postedThrough = usePostedThroughDay();

  if (authLoading || !user) return null;

  return (
    <DashboardView
      accounts={{
        accounts: accounts.reconciliationAccounts,
        status: cardStatus(accounts.isLoading, accounts.error !== undefined),
      }}
      annuities={{
        annuities: annuities.annuities,
        status: cardStatus(annuities.isLoading, annuities.error !== undefined),
      }}
      expenses={{
        count: expenses.reconciliationExpenses.length,
        status: cardStatus(expenses.isLoading, expenses.error !== undefined),
      }}
      goals={{
        goals: goals.goals,
        status: cardStatus(goals.isLoading, goals.error !== undefined),
      }}
      investments={{
        data: investments,
        isOutOfDate: investments.refreshFailed,
        status: cardStatus(investments.isLoading, investments.loadFailed),
      }}
      ledgers={{
        // A failed refetch keeps the last list, as on the Ledgers page.
        isOutOfDate: ledgers.error !== null,
        ledgers: ledgers.ledgers,
        month: calendarDayMonth(todayCalendarDay()),
        // Transactions that fail to load leave the ledgers' figures showing.
        status: cardStatus(
          ledgers.isLoading ||
            (transactions.isLoading && transactions.error === undefined),
          ledgers.error !== null && ledgers.ledgers.length === 0,
        ),
        // Posted only, as the balances count them: a scheduled transaction
        // shows from its date (#1157).
        transactions:
          transactions.error === undefined
            ? postedTransactions(transactions.transactions, postedThrough)
            : undefined,
      }}
      reconcile={{
        hasCashAccounts: month.hasCashAccounts,
        hasUnreadableHolding: month.hasUnreadableHolding,
        isLastUnavailable: month.isLastUnavailable,
        isOutOfDate: month.refreshFailed,
        lastClosed: month.lastClosed,
        lastMonth: month.lastMonth,
        outcome: month.outcome,
        status: cardStatus(month.isLoading, month.error !== undefined),
      }}
    />
  );
}
