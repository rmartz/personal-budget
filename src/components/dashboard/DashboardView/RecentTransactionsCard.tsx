"use client";

import { LEDGERS_LINK } from "@/components/app-shell/AppShellNav/nav-links";
import {
  DashboardCard,
  type DashboardCardStatus,
} from "@/components/dashboard/DashboardCard";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import { formatCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  investedChangeOf,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { formatCurrency, formatSignedCurrency } from "@/lib/formatters";
import { recentTransactions } from "@/lib/ledgers/month-activity";
import type { Ledger } from "@/lib/types";
import { cn } from "@/lib/utils";

const RECENT_TRANSACTIONS_SHOWN = 5;

export interface RecentTransactionsCardProps {
  className?: string;
  /** The ledgers its rows are labelled by may be the last good ones. */
  isOutOfDate?: boolean;
  /** One or more ledgers, or none while they load. */
  ledgers: Ledger[];
  status: DashboardCardStatus;
  /** Every ledger's transactions; undefined if they couldn't load. */
  transactions: BudgetLedgerTransaction[] | undefined;
}

/**
 * The latest money in and out across the Ledgers, each labelled by its
 * ledger when there are several. The whole card opens the one Ledger, where
 * they are listed, or else the Ledgers list: there is no page of every
 * transaction.
 */
export function RecentTransactionsCard({
  className,
  isOutOfDate = false,
  ledgers,
  status,
  transactions,
}: RecentTransactionsCardProps) {
  const [only] = ledgers.length === 1 ? ledgers : [];
  const ledgerNames =
    ledgers.length > 1
      ? new Map(ledgers.map((l) => [l.id, l.name]))
      : undefined;
  const recent =
    transactions === undefined
      ? []
      : recentTransactions(transactions, RECENT_TRANSACTIONS_SHOWN).map(
          (tx) => ({ ledgerName: ledgerNames?.get(tx.ledgerId), tx }),
        );

  return (
    <DashboardCard
      className={className}
      detail={
        transactions === undefined
          ? COPY.transactionsUnavailable
          : transactions.length === 0
            ? COPY.noTransactions
            : undefined
      }
      href={
        only === undefined
          ? LEDGERS_LINK.href
          : `${LEDGERS_LINK.href}/${encodeURIComponent(only.id)}`
      }
      isOutOfDate={isOutOfDate}
      status={status}
      title={COPY.recentTransactions}
    >
      {recent.length > 0 && (
        <ul className="flex flex-col divide-y text-sm">
          {recent.map(({ ledgerName, tx }) => (
            <li
              key={`${tx.ledgerId}/${tx.id}`}
              className="flex items-baseline justify-between gap-3 py-1"
            >
              <span className="min-w-0 wrap-anywhere">
                {tx.description}
                <span className="block text-xs text-muted-foreground">
                  {formatCalendarDay(tx.date)}
                  {ledgerName !== undefined && ` · ${ledgerName}`}
                </span>
              </span>
              {/* A move between cash and investments (#1137) changes no
                  total, so it shows which way it went, muted. */}
              <span
                className={cn(
                  "shrink-0 tabular-nums",
                  isInvestmentMove(tx) && "text-muted-foreground",
                )}
              >
                {isInvestmentMove(tx)
                  ? investedChangeOf(tx) < 0
                    ? COPY.moveToCash(formatCurrency(-investedChangeOf(tx)))
                    : COPY.moveToInvestments(
                        formatCurrency(investedChangeOf(tx)),
                      )
                  : formatSignedCurrency(
                      tx.type === BudgetLedgerTransactionType.Expense
                        ? -tx.amount
                        : tx.amount,
                    )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
