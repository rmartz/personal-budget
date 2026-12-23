"use client";

import { useState } from "react";

import { RECORD_TRADES_DIALOG_COPY as COPY } from "@/components/investments/RecordTradesDialog/RecordTradesDialog.copy";
import { RecordTradesDialogView } from "@/components/investments/RecordTradesDialog/RecordTradesDialogView";
import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import {
  addedTradeRow,
  netOfRows,
  type RowTrade,
  type TradeRow,
  tradesFromRows,
} from "@/lib/investment-trades/new-trade";

export interface RecordTradesDialogProps {
  holdings: Pick<InvestmentAccount, "id" | "name">[];
  /** The rows to start from: the recommended holdings (`prefilledTradeRows`). */
  initialRows: TradeRow[];
  onClose: () => void;
  /** Saves the trades, every one or none. */
  onSubmit: (trades: RowTrade[]) => Promise<unknown>;
  /** This month's recommended trade, signed, to compare the total with. */
  recommendedAmount?: number;
  /** The user's today, the date the trades start on. */
  today: CalendarDay;
}

/**
 * Records a month's trades of several holdings at once (#1080). Mount it to
 * open it, so each opening starts from the month's recommendation again.
 */
export function RecordTradesDialog({
  holdings,
  initialRows,
  onClose,
  onSubmit,
  recommendedAmount,
  today,
}: RecordTradesDialogProps) {
  const [rows, setRows] = useState(initialRows);
  const [date, setDate] = useState<string>(today);
  const [dateError, setDateError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nameById = new Map(holdings.map(({ id, name }) => [id, name]));
  const shownIds = new Set(rows.map(({ holdingId }) => holdingId));

  function changeRow(holdingId: string, change: Partial<TradeRow>) {
    setRows((current) =>
      current.map((row) =>
        row.holdingId === holdingId ? { ...row, ...change } : row,
      ),
    );
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    const nextDateError = isCalendarDay(date)
      ? undefined
      : COPY.dateRequiredError;
    const trades = tradesFromRows(rows, date);
    setDateError(nextDateError);
    setSubmitError(trades.length === 0 ? COPY.noAmountError : undefined);
    if (nextDateError !== undefined || trades.length === 0) return;
    setIsSubmitting(true);
    try {
      await onSubmit(trades);
      onClose();
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <RecordTradesDialogView
      addableHoldings={holdings.filter(({ id }) => !shownIds.has(id))}
      date={date}
      dateError={dateError}
      isPrefilled={initialRows.length > 0}
      netTotal={netOfRows(rows)}
      isSubmitting={isSubmitting}
      onAddHolding={(holdingId) => {
        setRows((current) => [
          ...current,
          addedTradeRow(holdingId, initialRows),
        ]);
      }}
      onAmountChange={(holdingId, amount) => {
        changeRow(holdingId, { amount });
      }}
      onClose={onClose}
      onDateChange={setDate}
      onKindChange={(holdingId, kind) => {
        changeRow(holdingId, { kind });
      }}
      onRemoveRow={(holdingId) => {
        setRows((current) =>
          current.filter((row) => row.holdingId !== holdingId),
        );
      }}
      onSubmit={() => void handleSubmit()}
      recommendedAmount={recommendedAmount}
      rows={rows.map((row) => ({
        ...row,
        holdingName: nameById.get(row.holdingId) ?? "",
      }))}
      submitError={submitError}
    />
  );
}
