"use client";

import { useState } from "react";

import { RECORD_TRADES_DIALOG_COPY as COPY } from "@/components/investments/RecordTradesDialog/RecordTradesDialog.copy";
import { RecordTradesDialogView } from "@/components/investments/RecordTradesDialog/RecordTradesDialogView";
import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import {
  type RowTrade,
  type TradeRow,
  tradesFromRows,
} from "@/lib/investment-trades/new-trade";

export interface RecordTradesDialogProps {
  holdings: Pick<InvestmentAccount, "id" | "name">[];
  /** The rows to start from, one per holding (`prefilledTradeRows`). */
  initialRows: TradeRow[];
  /** The rows started from this month's recommendation. */
  isPrefilled?: boolean;
  onClose: () => void;
  /** Saves the trades, every one or none. */
  onSubmit: (trades: RowTrade[]) => Promise<unknown>;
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
  isPrefilled = false,
  onClose,
  onSubmit,
  today,
}: RecordTradesDialogProps) {
  const [rows, setRows] = useState(initialRows);
  const [date, setDate] = useState<string>(today);
  const [dateError, setDateError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nameById = new Map(holdings.map(({ id, name }) => [id, name]));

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
      date={date}
      dateError={dateError}
      isPrefilled={isPrefilled}
      isSubmitting={isSubmitting}
      onAmountChange={(holdingId, amount) => {
        changeRow(holdingId, { amount });
      }}
      onClose={onClose}
      onDateChange={setDate}
      onKindChange={(holdingId, kind) => {
        changeRow(holdingId, { kind });
      }}
      onSubmit={() => void handleSubmit()}
      rows={rows.map((row) => ({
        ...row,
        holdingName: nameById.get(row.holdingId) ?? "",
      }))}
      submitError={submitError}
    />
  );
}
