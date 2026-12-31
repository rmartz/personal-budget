"use client";

import { useState } from "react";

import {
  type BillForm,
  billFormErrors,
  billFormOf,
  billInputOf,
  formAmount,
  formFigures,
  replannedEdited,
} from "@/components/bills/BillDialog/bill-form";
import { defaultFirstDue } from "@/components/bills/BillDialog/bill-form-schedule";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import type { ProjectedFrom } from "@/lib/bills/edit-projection";
import { calendarDayMonth, todayCalendarDay } from "@/lib/dates";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { formatCurrency } from "@/lib/formatters";

export interface UseBillFormOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bill: BillInput | undefined;
  projectedFrom: ProjectedFrom | undefined;
  editedUpcomingCount: number;
  freeMoney: number | undefined;
  /** The dialog asks for a Ledger and none is chosen. */
  lacksLedger: boolean;
  onSubmit: (input: NewBillInput) => Promise<void>;
}

/**
 * The Bill dialog's form (#1291): what the user has entered, its errors and
 * figures, and saving it. Each opening starts from the Bill as it is now.
 */
export function useBillForm({
  open,
  onOpenChange,
  bill,
  projectedFrom,
  editedUpcomingCount,
  freeMoney,
  lacksLedger,
  onSubmit,
}: UseBillFormOptions) {
  const isEdit = bill !== undefined;
  const today = todayCalendarDay();
  const [form, setForm] = useState<BillForm>(() => billFormOf(bill, today));
  // "Already set aside" follows its default until the user types in it.
  const [setAsideTouched, setSetAsideTouched] = useState(false);
  const [errors, setErrors] = useState<ReturnType<typeof billFormErrors>>({});
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reset = () => {
    setForm(billFormOf(bill, today));
    setSetAsideTouched(false);
    setErrors({});
    setSubmitError(undefined);
  };
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }

  const defaultDue = defaultFirstDue(form, today);
  // An empty "Next due" counts as its default everywhere but in its field.
  const dated: BillForm = {
    ...form,
    firstDue: form.firstDue === "" ? (defaultDue ?? "") : form.firstDue,
  };

  // Each row mounts its Edit dialog closed: its 36-month projection waits
  // until it opens.
  const { hint, setAside } = open
    ? formFigures(dated, {
        freeMoney,
        projectedFrom,
        isEdit,
        month: calendarDayMonth(today),
        setAsideTouched,
      })
    : { hint: undefined, setAside: form.setAside };
  const shown = { ...dated, setAside };

  const update = (change: Partial<BillForm>) => {
    setForm((current) => ({ ...current, ...change }));
    setErrors({});
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && isSubmitting) return;
    if (!next) reset();
    onOpenChange(next);
  };

  /** `hasPartialDue`: "Next due" is half typed, which its value calls empty. */
  const handleSubmit = async (hasPartialDue: boolean) => {
    if (isSubmitting) return;
    const found = {
      ...billFormErrors(shown, isEdit, today, freeMoney, formatCurrency),
      ...(hasPartialDue ? { firstDue: COPY.nextDueInvalid } : {}),
      ...(lacksLedger
        ? {
            ledger: FORM_ERRORS_COPY.requiredField({ field: COPY.ledgerLabel }),
          }
        : {}),
    };
    setErrors(found);
    const input = billInputOf(shown);
    if (Object.keys(found).length > 0 || input === undefined) return;
    setSubmitError(undefined);
    setIsSubmitting(true);
    try {
      await onSubmit(isEdit ? { ...input, setAside: 0 } : input);
      onOpenChange(false);
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    defaultDue,
    errors,
    form,
    handleOpenChange,
    handleSubmit,
    hint,
    isLowered:
      bill !== undefined && (formAmount(form) ?? Infinity) < bill.periodAmount,
    isSubmitting,
    replans: replannedEdited(form, bill?.cadence, editedUpcomingCount, today),
    setAside,
    submitError,
    touchSetAside: () => {
      setSetAsideTouched(true);
    },
    update,
  };
}
