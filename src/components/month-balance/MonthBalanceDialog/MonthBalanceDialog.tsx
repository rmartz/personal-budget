"use client";

import { useState } from "react";

import { MONTH_BALANCE_DIALOG_COPY as COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import {
  MonthBalanceDialogView,
  type MonthBalanceFieldView,
} from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import { formatReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

/**
 * The amounts changed in the dialog, by field key. Never a blank: clearing a
 * recorded balance is left to Reconcile.
 */
export type MonthBalanceChanges = Record<string, number>;

/**
 * Why a field's amount can't be saved: a recorded balance blanked, or the
 * dialog's only field left blank. A blank beside other fields is allowed.
 */
function blankError(
  field: MonthBalanceFieldView,
  amount: number | undefined,
  isOnlyField: boolean,
): string | undefined {
  if (amount !== undefined) return undefined;
  return field.amount !== undefined || isOnlyField
    ? FORM_ERRORS_COPY.requiredField({ field: field.label })
    : undefined;
}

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
 *
 * A value is required: a field that has one can't be blanked, and at least
 * one field must be filled. A field still blank for the month may stay blank
 * beside a filled one (a card's total before its statement, say).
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
  const [amounts, setAmounts] = useState<Record<string, number | undefined>>(
    () => Object.fromEntries(fields.map((field) => [field.key, field.amount])),
  );
  // Errors show once Save has been tried, then follow each edit.
  const [hasTriedSave, setHasTriedSave] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMonthClosed, setIsMonthClosed] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const monthLabel = formatReconciliationMonth(opened.month);
  const allBlank = opened.fields.every(
    (field) => amounts[field.key] === undefined,
  );
  const fieldErrors: Record<string, string> = {};
  for (const field of opened.fields) {
    const error = blankError(
      field,
      amounts[field.key],
      opened.fields.length === 1,
    );
    if (error !== undefined) fieldErrors[field.key] = error;
  }
  const formError =
    opened.fields.length > 1 && allBlank ? COPY.requiredOneError : undefined;
  const isValid = Object.keys(fieldErrors).length === 0 && !allBlank;

  async function handleSubmit() {
    if (isSubmitting || isMonthClosed) return;
    setHasTriedSave(true);
    if (!isValid) return;
    const changes: MonthBalanceChanges = Object.fromEntries(
      opened.fields.flatMap((field) => {
        const amount = amounts[field.key];
        return amount !== undefined && amount !== field.amount
          ? [[field.key, amount]]
          : [];
      }),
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
        error: hasTriedSave ? fieldErrors[field.key] : undefined,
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
      submitError={submitError ?? (hasTriedSave ? formError : undefined)}
      title={title}
    />
  );
}
