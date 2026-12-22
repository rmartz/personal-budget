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
import { LedgerActivity } from "@/components/dashboard/DashboardView/LedgerActivity";
import {
  StartingBalancePrompt,
  type StartingBalancePromptProps,
} from "@/components/ledger-detail/StartingBalancePrompt";
import { OverspentLabel } from "@/components/ledgers/OverspentLabel";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { currencyFormatter } from "@/lib/formatters";
import { totalLedgerBalance } from "@/lib/ledgers/ledger-totals";
import { isOverspent } from "@/lib/reconciliation/ledger-balance";
import type { Ledger } from "@/lib/types";

export interface LedgersCardProps {
  isOutOfDate?: boolean;
  ledgers: Ledger[];
  /** The month "this month" means, as `YYYY-MM`. */
  month: string;
  onLoadStarting: StartingBalancePromptProps["onLoadStarting"];
  onSaveLedger: StartingBalancePromptProps["onSaveLedger"];
  status: DashboardCardStatus;
  /** Every ledger's transactions; undefined if they couldn't load. */
  transactions: BudgetLedgerTransaction[] | undefined;
}

/**
 * The ledgers' money and activity. With one ledger it is that ledger's
 * Transactions, as the nav names it (#1102); otherwise the Ledgers, totalled
 * and with each transaction labelled by its ledger.
 */
export function LedgersCard({
  isOutOfDate = false,
  ledgers,
  month,
  onLoadStarting,
  onSaveLedger,
  status,
  transactions,
}: LedgersCardProps) {
  const target = ledgerNavTargetOf(ledgers);
  const link = ledgerNavLink(target);
  const single = target.kind === "single" ? ledgers[0] : undefined;
  const overspent = ledgers.filter((l) => isOverspent(l.cashBalance));
  const isEmpty = ledgers.length === 0;
  const cash = ledgers.reduce((sum, l) => sum + l.cashBalance, 0);
  const invested = ledgers.reduce((sum, l) => sum + l.investmentBalance, 0);
  const ledgerNames =
    single === undefined
      ? new Map(ledgers.map((l) => [l.id, l.name]))
      : undefined;

  return (
    <DashboardCard
      className="sm:col-span-2 lg:col-span-3"
      detail={
        isEmpty
          ? COPY.noLedgers
          : single === undefined
            ? COPY.ledgersActive(ledgers.length)
            : undefined
      }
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
      {overspent.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1 text-sm">
          {overspent.map((ledger) => (
            <li key={ledger.id} className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 break-words">{ledger.name}</span>
              <span className="font-medium text-destructive tabular-nums">
                {currencyFormatter.format(ledger.cashBalance)}
              </span>
              <OverspentLabel />
            </li>
          ))}
        </ul>
      )}
      {single !== undefined && (
        // Above the card's stretched link, so its buttons can be pressed.
        <div className="relative z-10">
          <StartingBalancePrompt
            ledger={single}
            isEmpty={transactions?.length === 0}
            onLoadStarting={onLoadStarting}
            onSaveLedger={onSaveLedger}
          />
        </div>
      )}
      {!isEmpty && (
        <LedgerActivity
          ledgerNames={ledgerNames}
          month={month}
          transactions={transactions}
        />
      )}
    </DashboardCard>
  );
}
