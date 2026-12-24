"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerTotalCard } from "@/components/ledger-detail/LedgerSummaryCards/LedgerTotalCard";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type CalendarDay,
  calendarDayMonth,
  todayCalendarDay,
} from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { formatCurrency, formatSignedCurrency } from "@/lib/formatters";
import { investedPartOfFree } from "@/lib/ledgers/available-money";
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
  /** The ledger's posted transactions (`splitScheduled`): this month's figures come from these. */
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
  /**
   * What the scheduled transactions change the total by, signed (#1157,
   * #1177), shown under the total; leave it undefined when none is scheduled
   * or they net to zero.
   */
  scheduledChange?: number;
}

export function LedgerSummaryCards({
  ledger,
  transactions,
  isLoading = false,
  showSplit = false,
  available,
  scheduledChange,
}: LedgerSummaryCardsProps) {
  const cashBalance = ledger?.cashBalance ?? 0;
  const investmentBalance = ledger?.investmentBalance ?? 0;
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
  // Free counts invested money too (#1228): say how much, since spending
  // that part means selling investments.
  const investedFree =
    shownAvailable === undefined
      ? 0
      : investedPartOfFree({ available: shownAvailable, investmentBalance });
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
      <LedgerTotalCard
        cashBalance={cashBalance}
        investmentBalance={investmentBalance}
        overspent={overspent}
        investedShort={investedShort}
        shownAvailable={shownAvailable}
        investedFree={investedFree}
        scheduledChange={scheduledChange}
        showSplit={showSplit}
      />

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
              <p className="tabular-nums text-lg font-semibold">
                {cashPercent}%
              </p>
              <p
                className={cn(
                  "tabular-nums text-sm text-muted-foreground",
                  overspent > 0 && "text-destructive",
                )}
              >
                {formatCurrency(cashBalance)}{" "}
                <span data-testid="cash-month-change">
                  <InfoTooltip label={LEDGER_DETAIL_COPY.monthChangeHint}>
                    {LEDGER_DETAIL_COPY.monthChange(
                      formatSignedCurrency(cashChange),
                    )}
                  </InfoTooltip>
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">
                {LEDGER_DETAIL_COPY.splitInvestmentLabel}
              </p>
              <p className="tabular-nums text-lg font-semibold">
                {investedPercent}%
              </p>
              <p
                className={cn(
                  "tabular-nums text-sm text-muted-foreground",
                  isInvestmentNegative(investmentBalance) && "text-destructive",
                )}
              >
                {formatCurrency(investmentBalance)}{" "}
                <span data-testid="invested-month-change">
                  <InfoTooltip label={LEDGER_DETAIL_COPY.monthChangeHint}>
                    {LEDGER_DETAIL_COPY.monthChange(
                      formatSignedCurrency(investmentChange),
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
            <span className="tabular-nums">
              {formatCurrency(activity.deposits)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span>{LEDGER_DETAIL_COPY.monthExpensesLabel}</span>
            <span className="tabular-nums">
              {formatCurrency(activity.spending)}
            </span>
          </div>
          {activity.transfers !== undefined && (
            <div className="flex justify-between text-sm">
              <InfoTooltip label={LEDGER_DETAIL_COPY.monthTransfersHint}>
                {LEDGER_DETAIL_COPY.monthTransfersLabel}
              </InfoTooltip>
              <span className="tabular-nums">
                {formatSignedCurrency(activity.transfers)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t pt-2 text-sm font-medium">
            {/* Positive either way, so a month where more went out than came
                in doesn't read as being in the red (#1208). */}
            <span>
              {monthlyNet < 0
                ? LEDGER_DETAIL_COPY.monthNetOutLabel
                : monthlyNet > 0
                  ? LEDGER_DETAIL_COPY.monthNetInLabel
                  : LEDGER_DETAIL_COPY.monthNetLabel}
            </span>
            <span className="tabular-nums">
              {formatCurrency(Math.abs(monthlyNet))}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
