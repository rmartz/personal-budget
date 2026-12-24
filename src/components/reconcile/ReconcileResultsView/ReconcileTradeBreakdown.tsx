"use client";

import type { ReactNode } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow";
import type { Posture } from "@/lib/firebase/schema/investments";
import {
  currencyFormatter,
  formatCurrency,
  formatSignedCurrency,
} from "@/lib/formatters";
import { toCents } from "@/lib/reconciliation/to-cents";
import type { TradeLimit, TradeSteps } from "@/lib/reconciliation/trade-steps";

export interface ReconcileTradeBreakdownProps {
  /** The ledgers' trades, for a month with no steps to show. */
  ledgerTrades: number;
  /** The posture, for a month with no steps to show. */
  posture: Posture;
  steps: TradeSteps | undefined;
}

interface TradeRow {
  className?: string;
  key: string;
  label: ReactNode;
  subtracted?: boolean;
  value: string;
}

/**
 * The steps `recommendTrade` took to the month's trade, signed so a buy is
 * positive and a sale negative: the ledgers' trades, then what was already
 * invested and the posture, each only when it changed something. What was
 * already invested is taken away from a buy, so it shows with a "−" before its
 * label and its own sign: positive normally, negative after a sale earlier in
 * the month, which adds to the buy. When a limit held the trade back (the
 * cash, or the holdings' worth), they add up to a planned trade instead,
 * followed by a row for each of the cash's limits so the rows still add up
 * (#1213): the planned trade dropped and the cash shortfall in its place, or
 * what a buy goes beyond the free cash. A sale the holdings' worth caps shows
 * the sale needed and their worth, and the trade is the lesser of the two. The
 * outcome's tooltip names the limit. Below a rule, the posture the trade
 * was worked out under and the trade. A month closed
 * before the steps were stored shows the ledgers' trades and the posture.
 */
const money = (amount: number) => currencyFormatter.format(amount);

/** What set the trade apart from the planned one, for the outcome's tooltip. */
function limitHintOf(limit: TradeLimit): string {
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
  }
}

/** The cash's rows between the planned trade and the trade, each when set. */
function cashLimitRows(steps: TradeSteps): TradeRow[] {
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
          <InfoTooltip label={COPY.beyondFreeCashStepHint}>
            {COPY.beyondFreeCashStep}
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
function holdingsRows(steps: TradeSteps, cashRows: TradeRow[]): TradeRow[] {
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

export function ReconcileTradeBreakdown({
  ledgerTrades,
  posture,
  steps,
}: ReconcileTradeBreakdownProps) {
  const ledgersLabel = (
    <InfoTooltip label={COPY.ledgerTradesHint}>
      {COPY.ledgerTradesStep}
    </InfoTooltip>
  );
  const stepRows: TradeRow[] =
    steps === undefined
      ? [
          {
            key: "ledgers",
            label: ledgersLabel,
            value: formatSignedCurrency(toCents(ledgerTrades)),
          },
        ]
      : [
          { key: "ledgers", label: ledgersLabel, value: steps.ledgers },
          // What was already sold this month (#1080) takes a sale down, so it
          // adds to the signed sum; what was already bought takes a buy down.
          steps.alreadyInvested > 0
            ? {
                key: "sold",
                label: (
                  <InfoTooltip label={COPY.alreadySoldHint}>
                    {COPY.alreadySoldStep}
                  </InfoTooltip>
                ),
                value: steps.alreadyInvested,
              }
            : {
                key: "invested",
                label: (
                  <InfoTooltip label={COPY.alreadyInvestedHint}>
                    {COPY.alreadyInvestedStep}
                  </InfoTooltip>
                ),
                subtracted: true,
                // Taken away, so a reduction reads positive. `+ 0` turns a −0
                // into 0.
                value: -steps.alreadyInvested + 0,
              },
          {
            key: "posture",
            // The posture the stored trade was worked out under, which the
            // live posture may since have left.
            label: (
              <InfoTooltip label={COPY.postureStepHint}>
                {COPY.postureStep({
                  posture: COPY.postureLabels[steps.postureUsed],
                })}
              </InfoTooltip>
            ),
            value: steps.posture,
          },
        ]
          .filter((row) => row.key === "ledgers" || row.value !== 0)
          .map((row) => ({
            ...row,
            value:
              row.subtracted === true
                ? formatCurrency(row.value)
                : formatSignedCurrency(row.value),
          }));
  const limit = steps?.limit;
  const cashRows = steps ? cashLimitRows(steps) : [];
  // What held the trade back, measured before any trade, so the outcome
  // explains itself without a row that depends on it.
  const limitHint = limit && limitHintOf(limit);
  const outcomeLabel =
    steps === undefined
      ? undefined
      : steps.amount > 0
        ? COPY.toInvest
        : steps.amount < 0
          ? COPY.toSell
          : steps.alreadyInvested !== 0
            ? COPY.noTradeAfterRecorded
            : COPY.noTrade;
  const rows: TradeRow[] = [
    ...stepRows,
    ...(steps && limit
      ? [
          {
            key: "planned",
            label: (
              <InfoTooltip label={COPY.plannedTradeHint}>
                {COPY.plannedTrade}
              </InfoTooltip>
            ),
            value: formatSignedCurrency(steps.planned),
          },
          // Each of the cash's limits as a row of its own, so the rows add
          // up (#1213): a cash shortfall takes the planned trade's place, and
          // a buy goes no further than the free cash.
          ...cashRows,
          // A sale raises no more than the holdings are worth, so the trade
          // is the lesser of the sale needed and their worth.
          ...(limit.by === "holdings" ? holdingsRows(steps, cashRows) : []),
        ]
      : []),
    {
      // The rule between the raw figures and the decision; not a total.
      className: "border-t-2",
      key: "posture-used",
      label: <InfoTooltip label={COPY.postureHint}>{COPY.posture}</InfoTooltip>,
      value: COPY.postureLabels[steps?.postureUsed ?? posture],
    },
    ...(steps && outcomeLabel
      ? [
          {
            className: "font-semibold [&>dt]:text-foreground",
            key: "total",
            label: (
              <InfoTooltip label={limitHint ?? COPY.tradeOutcomeHint}>
                {outcomeLabel}
              </InfoTooltip>
            ),
            value: formatSignedCurrency(steps.amount),
          },
        ]
      : []),
  ];

  return (
    <div role="group" aria-label={COPY.tradeBreakdown}>
      <dl className="divide-y">
        {rows.map(({ key, ...row }) => (
          <WorkedFigureRow key={key} {...row} />
        ))}
      </dl>
    </div>
  );
}
