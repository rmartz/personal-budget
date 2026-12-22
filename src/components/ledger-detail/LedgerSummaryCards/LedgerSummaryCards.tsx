"use client";

import { TriangleAlert } from "lucide-react";

import { InfoTooltip } from "@/components/info-tooltip";
import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type CalendarDay,
  calendarDayMonth,
  todayCalendarDay,
} from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { currencyFormatter, signedCurrencyFormatter } from "@/lib/formatters";
import { monthActivity } from "@/lib/ledgers/month-activity";
import {
  balanceCents,
  isInvestmentNegative,
  overspentAmount,
} from "@/lib/reconciliation/ledger-balance";
import { calculateLedgerPeriodChange } from "@/lib/reconciliation/ledger-period-change";
import { toCents } from "@/lib/reconciliation/to-cents";
import type { Ledger } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface LedgerSummaryCardsProps {
  ledger: Ledger | undefined;
  transactions: BudgetLedgerTransaction[];
  /** The ledger or its transactions are still loading. */
  isLoading?: boolean;
  /** Break the balance down into cash and investments. */
  showSplit?: boolean;
  /**
   * The money the ledger has free (`availableLedgerMoney`): unassigned money
   * less what overspent goals owe. Shown as "$X free" above zero and as
   * "$X overallocated" below it (#1107); leave it undefined when it can't be
   * known.
   */
  available?: number;
}

export function LedgerSummaryCards({
  ledger,
  transactions,
  isLoading = false,
  showSplit = false,
  available,
}: LedgerSummaryCardsProps) {
  const cashBalance = ledger?.cashBalance ?? 0;
  const investmentBalance = ledger?.investmentBalance ?? 0;
  const totalBalance = cashBalance + investmentBalance;
  const overspent = overspentAmount(cashBalance);
  // Investments below zero, after a move took more than they held (#1137).
  const investedShort = isInvestmentNegative(investmentBalance)
    ? toCents(-investmentBalance)
    : 0;
  // In whole cents, so float dust never shows as free or overallocated. Free
  // money below zero by the overspend is that overspend, which the notice
  // above already says: only what budgets and goals hold beyond it is
  // overallocation.
  const freeOrOverallocated =
    available === undefined
      ? undefined
      : toCents(available < 0 ? Math.min(0, available + overspent) : available);
  const shownAvailable =
    freeOrOverallocated === undefined || freeOrOverallocated === 0
      ? undefined
      : freeOrOverallocated;
  // Shares of what the ledger holds: cash below zero (a starting deficit or
  // overspending, #1155) holds none, so the split never reads below 0% or
  // above 100%.
  const heldCash = Math.max(0, cashBalance);
  const held = heldCash + Math.max(0, investmentBalance);
  const cashPercent = held > 0 ? Math.round((heldCash / held) * 100) : 0;
  const investedPercent = held > 0 ? 100 - cashPercent : 0;

  const thisMonth = calendarDayMonth(todayCalendarDay());
  const isThisMonth = (date: CalendarDay) =>
    calendarDayMonth(date) === thisMonth;
  const { cashChange, investmentChange } = calculateLedgerPeriodChange({
    ledger: ledger ?? {},
    inPeriod: isThisMonth,
    transactions,
  });
  // The same figures as the dashboard's This month (#1134). Transfers to and
  // from other ledgers are neither deposits nor expenses, but Net counts them
  // so it still equals the cash change plus the invested change.
  const activity = monthActivity(transactions, thisMonth);
  // In whole cents, so float dust never reads as -$0.00.
  const monthlyNet = balanceCents(
    activity.deposits - activity.spending + (activity.transfers ?? 0),
  );

  // Until the ledger is known it may have a split, so one placeholder stands in
  // for the whole row instead of guessing the number of cards.
  return isLoading ? (
    <Skeleton className="h-36 w-full rounded-xl" />
  ) : (
    // With a split, tablets put the total on its own row: three cards across
    // are too narrow for large balances until lg.
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-2",
        showSplit && "lg:grid-cols-3",
      )}
    >
      <Card className={cn("p-4", showSplit && "md:col-span-2 lg:col-span-1")}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {LEDGER_DETAIL_COPY.totalSectionTitle}
        </p>
        <p
          className={cn(
            "mt-2 font-mono text-3xl font-semibold",
            (overspent > 0 || investedShort > 0) && "text-destructive",
          )}
        >
          {currencyFormatter.format(totalBalance)}
        </p>
        {overspent > 0 && (
          <p
            className="mt-2 flex items-start gap-1.5 text-sm text-destructive"
            data-testid="overspent-notice"
          >
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            {LEDGER_DETAIL_COPY.overspentNotice(
              currencyFormatter.format(overspent),
            )}
          </p>
        )}
        {investedShort > 0 && (
          <p
            className="mt-2 flex items-start gap-1.5 text-sm text-destructive"
            data-testid="invested-below-zero-notice"
          >
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            {LEDGER_DETAIL_COPY.investedBelowZeroNotice(
              currencyFormatter.format(investedShort),
            )}
          </p>
        )}
        {showSplit && (
          <p className="mt-1 text-sm text-muted-foreground">
            {LEDGER_DETAIL_COPY.totalSubLabel(
              currencyFormatter.format(cashBalance),
              currencyFormatter.format(investmentBalance),
            )}
          </p>
        )}
        {shownAvailable !== undefined && (
          <p
            className="mt-1 text-sm text-muted-foreground"
            data-testid="available-money"
          >
            {/* Neutral, not red: only a negative balance is bad. */}
            {shownAvailable > 0 ? (
              <InfoTooltip label={LEDGER_DETAIL_COPY.availableHint}>
                {LEDGER_DETAIL_COPY.available(
                  currencyFormatter.format(shownAvailable),
                )}
              </InfoTooltip>
            ) : (
              <InfoTooltip label={LEDGER_DETAIL_COPY.overallocatedHint}>
                {LEDGER_DETAIL_COPY.overallocated(
                  currencyFormatter.format(-shownAvailable),
                )}
              </InfoTooltip>
            )}
          </p>
        )}
      </Card>

      {showSplit && (
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {LEDGER_DETAIL_COPY.splitSectionTitle}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">
                {LEDGER_DETAIL_COPY.splitCashLabel}
              </p>
              <p className="font-mono text-lg font-semibold">{cashPercent}%</p>
              <p
                className={cn(
                  "font-mono text-sm text-muted-foreground",
                  overspent > 0 && "text-destructive",
                )}
              >
                {currencyFormatter.format(cashBalance)}{" "}
                <span data-testid="cash-month-change">
                  <InfoTooltip label={LEDGER_DETAIL_COPY.monthChangeHint}>
                    {LEDGER_DETAIL_COPY.monthChange(
                      signedCurrencyFormatter.format(cashChange),
                    )}
                  </InfoTooltip>
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">
                {LEDGER_DETAIL_COPY.splitInvestmentLabel}
              </p>
              <p className="font-mono text-lg font-semibold">
                {investedPercent}%
              </p>
              <p
                className={cn(
                  "font-mono text-sm text-muted-foreground",
                  isInvestmentNegative(investmentBalance) && "text-destructive",
                )}
              >
                {currencyFormatter.format(investmentBalance)}{" "}
                <span data-testid="invested-month-change">
                  <InfoTooltip label={LEDGER_DETAIL_COPY.monthChangeHint}>
                    {LEDGER_DETAIL_COPY.monthChange(
                      signedCurrencyFormatter.format(investmentChange),
                    )}
                  </InfoTooltip>
                </span>
              </p>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {LEDGER_DETAIL_COPY.monthSectionTitle}
        </p>
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span>{LEDGER_DETAIL_COPY.monthDepositsLabel}</span>
            <span className="font-mono">
              {currencyFormatter.format(activity.deposits)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span>{LEDGER_DETAIL_COPY.monthExpensesLabel}</span>
            <span className="font-mono">
              {currencyFormatter.format(activity.spending)}
            </span>
          </div>
          {activity.transfers !== undefined && (
            <div className="flex justify-between text-sm">
              <InfoTooltip label={LEDGER_DETAIL_COPY.monthTransfersHint}>
                {LEDGER_DETAIL_COPY.monthTransfersLabel}
              </InfoTooltip>
              <span className="font-mono">
                {signedCurrencyFormatter.format(activity.transfers)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t pt-2 text-sm font-medium">
            <span>{LEDGER_DETAIL_COPY.monthNetLabel}</span>
            <span className="font-mono">
              {currencyFormatter.format(monthlyNet)}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
