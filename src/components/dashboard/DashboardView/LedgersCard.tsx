"use client";

import {
  ledgerNavLink,
  ledgerNavTargetOf,
} from "@/components/app-shell/AppShellNav/nav-links";
import {
  DashboardCard,
  type DashboardCardStatus,
} from "@/components/dashboard/DashboardCard";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  currencyFormatter,
  formatCurrency,
  formatSignedCurrency,
} from "@/lib/formatters";
import { totalLedgerBalance } from "@/lib/ledgers/ledger-totals";
import { monthActivity } from "@/lib/ledgers/month-activity";
import { balanceCents } from "@/lib/reconciliation/ledger-balance";
import type { Ledger } from "@/lib/types";

export interface LedgersCardProps {
  isOutOfDate?: boolean;
  ledgers: Ledger[];
  /** The month "this month" means, as `YYYY-MM`. */
  month: string;
  status: DashboardCardStatus;
  /** Every ledger's transactions; undefined if they couldn't load. */
  transactions: BudgetLedgerTransaction[] | undefined;
}

/**
 * What all the Ledgers hold and how that changed this month. With one ledger
 * it is that ledger's Transactions, as the nav names it (#1102); otherwise
 * the Ledgers list. Each Ledger's balance and the latest transactions have
 * cards of their own beside it.
 */
export function LedgersCard({
  isOutOfDate = false,
  ledgers,
  month,
  status,
  transactions,
}: LedgersCardProps) {
  const link = ledgerNavLink(ledgerNavTargetOf(ledgers));
  const isEmpty = ledgers.length === 0;
  const cash = ledgers.reduce((sum, l) => sum + l.cashBalance, 0);
  const invested = ledgers.reduce((sum, l) => sum + l.investmentBalance, 0);
  // With no transactions at all the month has nothing to say.
  const activity =
    transactions === undefined || transactions.length === 0
      ? undefined
      : monthActivity(transactions, month);
  // Transfers between ledgers net to zero across them all, but a single
  // ledger's count, as on its own page (#1134). In whole cents, so float dust
  // never reads as -$0.00.
  const change =
    activity === undefined
      ? undefined
      : balanceCents(
          activity.deposits - activity.spending + (activity.transfers ?? 0),
        );

  return (
    <DashboardCard
      detail={isEmpty ? COPY.noLedgers : undefined}
      figure={
        isEmpty
          ? undefined
          : currencyFormatter.format(totalLedgerBalance(ledgers))
      }
      href={link.href}
      isOutOfDate={isOutOfDate}
      status={status}
      title={link.label}
    >
      {!isEmpty && (
        <p className="text-sm text-muted-foreground tabular-nums">
          {COPY.cashAndInvested(
            currencyFormatter.format(cash),
            currencyFormatter.format(invested),
          )}
        </p>
      )}
      {!isEmpty && activity !== undefined && change !== undefined && (
        <div className="mt-1 text-sm tabular-nums">
          <p>{COPY.monthChange(formatSignedCurrency(change))}</p>
          <p className="text-muted-foreground">
            {COPY.monthInOut(
              formatCurrency(activity.deposits),
              formatCurrency(activity.spending),
            )}
          </p>
        </div>
      )}
    </DashboardCard>
  );
}
