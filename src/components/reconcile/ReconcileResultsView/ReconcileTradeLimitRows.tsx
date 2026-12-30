"use client";

import type { ReactNode } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { formatCurrency, formatSignedCurrency } from "@/lib/formatters";
import type { TradeLimit, TradeSteps } from "@/lib/reconciliation/trade-steps";

/** One row of the trade's worked figures. */
export interface TradeRow {
  className?: string;
  key: string;
  label: ReactNode;
  subtracted?: boolean;
  value: string;
}

const money = (amount: number) => formatCurrency(amount);

/** What set the trade apart from the planned one, for the outcome's tooltip. */
export function limitHintOf(limit: TradeLimit): string {
  switch (limit.by) {
    case "cashShortfall":
      return COPY.setByCashShortfall({ amount: money(limit.amount) });
    case "freeCash":
      return limit.amount === 0
        ? COPY.noFreeCash
        : COPY.setByFreeCash({ amount: money(limit.amount) });
    case "holdings":
      return limit.amount === 0
        ? COPY.noHoldingsToSell
        : limit.shortfall === undefined
          ? COPY.cappedByHoldings({ amount: money(limit.amount) })
          : COPY.cappedByHoldingsAfterShortfall({
              amount: money(limit.amount),
              shortfall: money(limit.shortfall),
            });
    case "scheduledDeposits":
      return limit.amount === 0
        ? COPY.noCashAfterDeposits
        : COPY.setByUnallocatedCash({ amount: money(limit.amount) });
  }
}

/** The cash's rows between the planned trade and the trade, each when set. */
export function cashLimitRows(steps: TradeSteps): TradeRow[] {
  const afterDeposits = steps.limit?.by === "scheduledDeposits";
  const rows: [number, TradeRow][] = [
    [
      steps.plannedDropped,
      {
        key: "planned-dropped",
        label: (
          <InfoTooltip label={COPY.plannedDroppedStepHint}>
            {COPY.plannedDroppedStep}
          </InfoTooltip>
        ),
        subtracted: true,
        // Taken away, so a dropped buy reads positive.
        value: formatCurrency(-steps.plannedDropped + 0),
      },
    ],
    [
      steps.cashShortfall,
      {
        key: "cash-shortfall",
        label: (
          <InfoTooltip label={COPY.cashShortfallStepHint}>
            {COPY.cashShortfallStep}
          </InfoTooltip>
        ),
        subtracted: true,
        value: formatCurrency(-steps.cashShortfall),
      },
    ],
    [
      steps.beyondFreeCash,
      {
        key: "beyond-free-cash",
        label: (
          <InfoTooltip
            label={
              afterDeposits
                ? COPY.beyondUnallocatedCashStepHint
                : COPY.beyondFreeCashStepHint
            }
          >
            {afterDeposits
              ? COPY.beyondUnallocatedCashStep
              : COPY.beyondFreeCashStep}
          </InfoTooltip>
        ),
        subtracted: true,
        value: formatCurrency(-steps.beyondFreeCash),
      },
    ],
  ];
  return rows.filter(([amount]) => amount !== 0).map(([, row]) => row);
}

/**
 * The sale needed, when the cash changed it from the planned trade, and what
 * the holdings are worth, which caps it.
 */
export function holdingsRows(
  steps: TradeSteps,
  cashRows: TradeRow[],
): TradeRow[] {
  const worth: TradeRow = {
    key: "holdings-worth",
    label: (
      <InfoTooltip label={COPY.holdingsWorthStepHint}>
        {COPY.holdingsWorthStep}
      </InfoTooltip>
    ),
    value: formatCurrency(steps.limit?.amount ?? 0),
  };
  return cashRows.length === 0
    ? [worth]
    : [
        {
          key: "needed",
          label: (
            <InfoTooltip label={COPY.neededSaleStepHint}>
              {COPY.neededSaleStep}
            </InfoTooltip>
          ),
          value: formatSignedCurrency(steps.needed),
        },
        worth,
      ];
}
