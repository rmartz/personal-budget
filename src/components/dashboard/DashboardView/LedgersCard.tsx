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
import { formatCurrency, formatSignedCurrency } from "@/lib/formatters";
import { totalLedgerBalance } from "@/lib/ledgers/ledger-totals";
import { monthActivity, monthNet } from "@/lib/ledgers/month-activity";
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
  const change = activity === undefined ? undefined : monthNet(activity);

  return (
    <DashboardCard
      detail={isEmpty ? COPY.noLedgers : undefined}
      figure={isEmpty ? undefined : formatCurrency(totalLedgerBalance(ledgers))}
      href={link.href}
      isOutOfDate={isOutOfDate}
      status={status}
      title={link.label}
    >
      {!isEmpty && (
        <p className="text-sm text-muted-foreground tabular-nums">
          {COPY.cashAndInvested(formatCurrency(cash), formatCurrency(invested))}
        </p>
      )}
      {!isEmpty && activity !== undefined && change !== undefined && (
        <div className="mt-1 text-sm tabular-nums">
          <p>{COPY.monthChange({ change: formatSignedCurrency(change) })}</p>
          <p className="text-muted-foreground">
            {COPY.monthInOut({
              deposits: formatCurrency(activity.deposits),
              spending: formatCurrency(activity.spending),
            })}
          </p>
        </div>
      )}
    </DashboardCard>
  );
}
