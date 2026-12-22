"use client";

import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import { formatCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  investedChangeOf,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { formatCurrency, formatSignedCurrency } from "@/lib/formatters";
import {
  monthActivity,
  recentTransactions,
} from "@/lib/ledgers/month-activity";

const RECENT_COUNT = 5;

export interface LedgerActivityProps {
  /** Each ledger's name, to label rows; leave out with a single ledger. */
  ledgerNames?: ReadonlyMap<string, string>;
  /** The month "this month" means, as `YYYY-MM`. */
  month: string;
  /** Every transaction in the ledgers shown; undefined if they couldn't load. */
  transactions: BudgetLedgerTransaction[] | undefined;
}

/** This month's money in and out, and the latest transactions. */
export function LedgerActivity({
  ledgerNames,
  month,
  transactions,
}: LedgerActivityProps) {
  // With no transactions at all, "No transactions yet" says it all.
  const activity =
    transactions === undefined || transactions.length === 0
      ? undefined
      : monthActivity(transactions, month);
  const recent =
    transactions === undefined
      ? []
      : recentTransactions(transactions, RECENT_COUNT).map((tx) => ({
          ledgerName: ledgerNames?.get(tx.ledgerId),
          tx,
        }));

  return (
    <div className="mt-1 flex flex-col gap-2 text-sm">
      {transactions === undefined && (
        <p className="text-muted-foreground">{COPY.transactionsUnavailable}</p>
      )}
      {activity !== undefined && (
        <p>
          {COPY.monthActivity(
            formatCurrency(activity.deposits),
            formatCurrency(activity.spending),
          )}
        </p>
      )}
      {transactions?.length === 0 && (
        <p className="text-muted-foreground">{COPY.noTransactions}</p>
      )}
      {recent.length > 0 && (
        <section aria-label={COPY.recentTransactions}>
          <h3 className="text-xs font-medium text-muted-foreground">
            {COPY.recentTransactions}
          </h3>
          <ul className="flex flex-col divide-y">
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
                {isInvestmentMove(tx) ? (
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {investedChangeOf(tx) < 0
                      ? COPY.moveToCash(formatCurrency(-investedChangeOf(tx)))
                      : COPY.moveToInvestments(
                          formatCurrency(investedChangeOf(tx)),
                        )}
                  </span>
                ) : (
                  <span className="shrink-0 tabular-nums">
                    {formatSignedCurrency(
                      tx.type === BudgetLedgerTransactionType.Expense
                        ? -tx.amount
                        : tx.amount,
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
