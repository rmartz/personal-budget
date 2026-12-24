"use client";

import { TriangleAlert } from "lucide-react";

import { InfoTooltip } from "@/components/info-tooltip";
import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { Card } from "@/components/ui/card";
import { formatCurrency, formatSignedCurrency } from "@/lib/formatters";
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
  scheduledChange,
  showSplit,
}: LedgerTotalCardProps) {
  const freeLine =
    shownAvailable === undefined
      ? undefined
      : shownAvailable > 0
        ? {
            ...LEDGER_DETAIL_COPY.available({
              amount: formatCurrency(shownAvailable),
            }),
            hint: LEDGER_DETAIL_COPY.availableHint,
          }
        : {
            ...LEDGER_DETAIL_COPY.overallocated({
              amount: formatCurrency(-shownAvailable),
            }),
            hint: LEDGER_DETAIL_COPY.overallocatedHint,
          };
  return (
    <Card className={cn("p-4", showSplit && "md:col-span-2 lg:col-span-1")}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {LEDGER_DETAIL_COPY.totalSectionTitle}
      </p>
      <p
        className={cn(
          "mt-2 tabular-nums text-3xl font-semibold",
          (overspent > 0 || investedShort > 0) && "text-destructive",
        )}
      >
        {formatCurrency(cashBalance + investmentBalance)}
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
          {LEDGER_DETAIL_COPY.overspentNotice(formatCurrency(overspent))}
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
            formatCurrency(investedShort),
          )}
        </p>
      )}
      {showSplit && (
        <p className="mt-1 text-sm text-muted-foreground">
          {LEDGER_DETAIL_COPY.totalSubLabel(
            formatCurrency(cashBalance),
            formatCurrency(investmentBalance),
          )}
        </p>
      )}
      {freeLine !== undefined && (
        <p
          className="mt-1 text-sm text-muted-foreground"
          data-testid="available-money"
        >
          {/* Neutral, not red: only a negative balance is bad. The tooltip
              explains the term, so it sits on that word, not the amount. */}
          {freeLine.before}
          <InfoTooltip label={freeLine.hint}>{freeLine.term}</InfoTooltip>
          {freeLine.after}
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
