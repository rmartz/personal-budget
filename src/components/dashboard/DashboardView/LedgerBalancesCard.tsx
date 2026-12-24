"use client";

import { ledgerNavLink } from "@/components/app-shell/AppShellNav/nav-links";
import {
  DashboardCard,
  type DashboardCardStatus,
} from "@/components/dashboard/DashboardCard";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import { OverspentLabel } from "@/components/ledgers/OverspentLabel";
import { formatCurrency } from "@/lib/formatters";
import { isOverspent } from "@/lib/reconciliation/ledger-balance";
import type { Ledger } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The most rows shown; the rest are counted. */
export const LEDGER_BALANCES_SHOWN = 5;

export interface LedgerBalancesCardProps {
  isOutOfDate?: boolean;
  /** Two or more ledgers, or none while they load: with one, the Ledgers card already is it. */
  ledgers: Ledger[];
  status: DashboardCardStatus;
}

/**
 * Each Ledger's cash, negative ones first. A negative Ledger is the only
 * state that needs action, so it leads, in red with its label; the rest
 * follow by balance, largest first, with no tone of their own.
 */
export function LedgerBalancesCard({
  isOutOfDate = false,
  ledgers,
  status,
}: LedgerBalancesCardProps) {
  const sorted = ledgers.toSorted(
    (a, b) =>
      Number(isOverspent(b.cashBalance)) - Number(isOverspent(a.cashBalance)) ||
      (isOverspent(a.cashBalance)
        ? a.cashBalance - b.cashBalance
        : b.cashBalance - a.cashBalance),
  );
  const shown = sorted.slice(0, LEDGER_BALANCES_SHOWN);
  const hiddenCount = sorted.length - shown.length;

  return (
    <DashboardCard
      href={ledgerNavLink({ kind: "list" }).href}
      isOutOfDate={isOutOfDate}
      status={status}
      title={COPY.ledgerBalances}
    >
      <ul className="flex flex-col divide-y text-sm">
        {shown.map((ledger) => (
          <li
            key={ledger.id}
            className="flex items-baseline justify-between gap-3 py-1"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="min-w-0 wrap-anywhere">{ledger.name}</span>
              {isOverspent(ledger.cashBalance) && <OverspentLabel />}
            </span>
            <span
              className={cn(
                "shrink-0 tabular-nums",
                isOverspent(ledger.cashBalance) &&
                  "font-medium text-destructive",
              )}
            >
              {formatCurrency(ledger.cashBalance)}
            </span>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {COPY.moreLedgers({ count: hiddenCount })}
        </p>
      )}
    </DashboardCard>
  );
}
