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
 * The amounts to save from the dialog, by field key. `null` clears a recorded
 * amount, which only a field that may be blank can do.
 */
export type MonthBalanceChanges = Record<string, number | null>;

type Amounts = Record<string, number | undefined>;

/**
 * Whether a field may be left blank: it is optional, or its fallback field
 * has an amount to stand in for it.
 */
function mayBeBlank(field: MonthBalanceFieldView, amounts: Amounts): boolean {
  return (
    field.optional === true ||
    (field.fallbackKey !== undefined &&
      amounts[field.fallbackKey] !== undefined)
  );
}

/** The amount to save for a field, `undefined` when there is nothing to. */
function changedAmount(
  field: MonthBalanceFieldView,
  amounts: Amounts,
): number | null | undefined {
  const amount = amounts[field.key];
  if (amount === field.amount && field.savesUnchanged !== true) {
    return undefined;
  }
  if (amount !== undefined) return amount;
  return mayBeBlank(field, amounts) ? null : undefined;
}

export interface MonthBalanceDialogProps {
  /**
   * The fields, each with the month's stored amount it starts from. Read
   * once, when the dialog opens, but for the amount of a field that
   * `savesUnchanged`, which is followed until it is edited.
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
 * a field left alone never overwrites an edit made meanwhile on Reconcile. A
 * field that `savesUnchanged` is saved even so, as entering it again counts.
 *
 * A field needs a value unless it is `optional` (a card's statement balance)
 * or names a `fallbackKey` whose field has one (a card's total, which then
 * counts as the statement balance, as on Reconcile). Such a field may stay
 * blank, and blanking one that has a value clears it.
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
  const [edits, setEdits] = useState<Amounts>({});
  // A field saved even if unchanged follows the live record until it is edited,
  // so it never puts back a balance replaced elsewhere since. Once a new month
  // has begun, the live record is no longer the one being saved.
  const liveFields = new Map(
    (month === opened.month ? fields : opened.fields).map((field) => [
      field.key,
      field,
    ]),
  );
  const amounts: Amounts = {
    ...Object.fromEntries(
      opened.fields.map((field) => [
        field.key,
        field.savesUnchanged === true
          ? liveFields.get(field.key)?.amount
          : field.amount,
      ]),
    ),
    ...edits,
  };
  // Errors show once Save has been tried, then follow each edit.
  const [hasTriedSave, setHasTriedSave] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMonthClosed, setIsMonthClosed] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const monthLabel = formatReconciliationMonth(opened.month);
  const fieldErrors: Record<string, string> = Object.fromEntries(
    opened.fields
      .filter(
        (field) =>
          amounts[field.key] === undefined && !mayBeBlank(field, amounts),
      )
      .map((field) => [
        field.key,
        FORM_ERRORS_COPY.requiredField({ field: field.label }),
      ]),
  );
  const isValid = Object.keys(fieldErrors).length === 0;

  async function handleSubmit() {
    if (isSubmitting || isMonthClosed) return;
    setHasTriedSave(true);
    if (!isValid) return;
    const changes: MonthBalanceChanges = {};
    for (const field of opened.fields) {
      const amount = changedAmount(field, amounts);
      if (amount !== undefined) changes[field.key] = amount;
    }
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
        placeholderAmount:
          field.fallbackKey === undefined
            ? undefined
            : amounts[field.fallbackKey],
        error: hasTriedSave ? fieldErrors[field.key] : undefined,
      }))}
      isSaveBlocked={isMonthClosed}
      loadFailed={loadFailed}
      isSubmitting={isSubmitting}
      monthLabel={monthLabel}
      onAmountChange={(key, amount) => {
        setEdits((previous) => ({ ...previous, [key]: amount }));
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
