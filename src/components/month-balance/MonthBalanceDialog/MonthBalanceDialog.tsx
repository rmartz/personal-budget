"use client";

import { useState } from "react";

import { MONTH_BALANCE_DIALOG_COPY as COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import {
  MonthBalanceDialogView,
  type MonthBalanceFieldView,
} from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialogView";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import { formatReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

/** The amounts changed in the dialog, by field key; `undefined` clears one. */
export type MonthBalanceChanges = Record<string, number | undefined>;

export interface MonthBalanceDialogProps {
  /**
   * The fields, each with the month's stored amount it starts from. Read
   * once, when the dialog opens.
   */
  fields: MonthBalanceFieldView[];
  /**
   * This month's stored amounts couldn't be loaded, so the fields start
   * blank and say so.
   */
  loadFailed?: boolean;
  /** The month the balances are for, `YYYY-MM`. Read once, when it opens. */
  month: string;
  onClose: () => void;
  /**
   * Saves the changed amounts as `month`'s balances: the month the dialog
   * opened for, even if a new one has begun since. Throws `MonthClosedError`
   * if that month has closed.
   */
  onSubmit: (changes: MonthBalanceChanges, month: string) => Promise<unknown>;
  title: string;
}

/**
 * Enters or corrects a month's balances for one account, card or holding.
 * Mount it to open it, so each opening starts from the stored amounts. Only
 * the amounts changed here are saved, compared with those it opened with, so
 * a field left alone never overwrites an edit made meanwhile on Reconcile.
 */
export function MonthBalanceDialog({
  fields,
  loadFailed = false,
  month,
  onClose,
  onSubmit,
  title,
}: MonthBalanceDialogProps) {
  // The props follow the live record; the dialog keeps what it opened with.
  const [opened] = useState(() => ({ fields, month }));
  const [amounts, setAmounts] = useState<MonthBalanceChanges>(() =>
    Object.fromEntries(fields.map((field) => [field.key, field.amount])),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMonthClosed, setIsMonthClosed] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const monthLabel = formatReconciliationMonth(opened.month);

  async function handleSubmit() {
    if (isSubmitting || isMonthClosed) return;
    const changes = Object.fromEntries(
      opened.fields
        .filter((field) => amounts[field.key] !== field.amount)
        .map((field) => [field.key, amounts[field.key]]),
    );
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    setSubmitError(undefined);
    setIsSubmitting(true);
    try {
      await onSubmit(changes, opened.month);
      onClose();
    } catch (error) {
      const monthClosed = error instanceof MonthClosedError;
      setIsMonthClosed(monthClosed);
      setSubmitError(
        monthClosed ? COPY.monthClosedError(monthLabel) : COPY.saveError,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <MonthBalanceDialogView
      fields={opened.fields.map((field) => ({
        ...field,
        amount: amounts[field.key],
      }))}
      isSaveBlocked={isMonthClosed}
      loadFailed={loadFailed}
      isSubmitting={isSubmitting}
      monthLabel={monthLabel}
      onAmountChange={(key, amount) => {
        setAmounts((previous) => ({ ...previous, [key]: amount }));
      }}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      onSubmit={() => void handleSubmit()}
      submitError={submitError}
      title={title}
    />
  );
}
