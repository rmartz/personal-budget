"use client";

import { TriangleAlert } from "lucide-react";

import { InfoTooltip } from "@/components/info-tooltip";
import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { Card } from "@/components/ui/card";
import { currencyFormatter, formatSignedCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface LedgerTotalCardProps {
  cashBalance: number;
  investmentBalance: number;
  /** How far the cash is below zero (`overspentAmount`); 0 when it isn't. */
  overspent: number;
  /** How far the invested money is below zero; 0 when it isn't. */
  investedShort: number;
  /** Free (positive) or overallocated (negative) money; undefined to show neither. */
  shownAvailable: number | undefined;
  /** How much of the free money is invested (`investedPartOfFree`); 0 when none is. */
  investedFree: number;
  /** What the scheduled transactions change the total by, signed; undefined when none is scheduled or they net to zero (#1177). */
  scheduledChange: number | undefined;
  showSplit: boolean;
}

/** The ledger's total balance card, part of `LedgerSummaryCards`. */
export function LedgerTotalCard({
  cashBalance,
  investmentBalance,
  overspent,
  investedShort,
  shownAvailable,
  investedFree,
  scheduledChange,
  showSplit,
}: LedgerTotalCardProps) {
  return (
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
        {currencyFormatter.format(cashBalance + investmentBalance)}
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
          {shownAvailable > 0 && investedFree > 0 ? (
            <InfoTooltip label={LEDGER_DETAIL_COPY.availableInvestedHint}>
              {LEDGER_DETAIL_COPY.availableInvested({
                amount: currencyFormatter.format(shownAvailable),
                invested: currencyFormatter.format(investedFree),
              })}
            </InfoTooltip>
          ) : shownAvailable > 0 ? (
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
      {scheduledChange !== undefined && (
        <p
          className="mt-1 text-sm text-muted-foreground"
          data-testid="scheduled-change"
        >
          <InfoTooltip label={LEDGER_DETAIL_COPY.scheduledChangeHint}>
            {LEDGER_DETAIL_COPY.scheduledChange({
              amount: formatSignedCurrency(scheduledChange),
            })}
          </InfoTooltip>
        </p>
      )}
    </Card>
  );
}
