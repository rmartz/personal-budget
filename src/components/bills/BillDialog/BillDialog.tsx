"use client";

import { useId, useState } from "react";

import {
  type BillForm,
  billFormErrors,
  billFormOf,
  billInputOf,
  formFigures,
  replacedEditedCount,
} from "@/components/bills/BillDialog/bill-form";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { BillDialogFooter } from "@/components/bills/BillDialog/BillDialogFooter";
import { BillFixedField } from "@/components/bills/BillDialog/BillFixedField";
import { BillNameAmountFields } from "@/components/bills/BillDialog/BillNameAmountFields";
import { BillScheduleFields } from "@/components/bills/BillDialog/BillScheduleFields";
import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import { calendarDayMonth, todayCalendarDay } from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";

export interface BillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The Bill being edited; leave it out to add one. */
  bill?: BillInput;
  /**
   * When editing: what its "About … a month" projects from this month on
   * (`BillRowFacts.projectedFromAmount`).
   */
  projectedFrom?: number;
  /** When editing: its payments not posted yet that the user has edited. */
  editedUpcomingCount?: number;
  /**
   * When adding: the Ledger's free money, which "Already set aside" defaults
   * from and can't pass. Leave it out while the Ledger is still being read.
   */
  freeMoney?: number;
  /** Undefined until they load; "Paid from" waits for them. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  /** Saves the Bill; `setAside` is $0 on an edit. */
  onSubmit: (input: NewBillInput) => Promise<void>;
}

/**
 * Adds a Bill to a Ledger, or edits one (#1291): its name, amount, schedule
 * and what pays it, and on a new one what is already set aside. The form
 * says what the Ledger will collect for it each month, from the funding
 * projection (design section 4a).
 */
export function BillDialog({
  open,
  onOpenChange,
  bill,
  projectedFrom,
  editedUpcomingCount = 0,
  freeMoney,
  accounts,
  cards,
  onSubmit,
}: BillDialogProps) {
  const isEdit = bill !== undefined;
  const baseId = useId();
  const [form, setForm] = useState<BillForm>(() => billFormOf(bill));
  // "Already set aside" follows its default until the user types in it.
  const [setAsideTouched, setSetAsideTouched] = useState(false);
  const [errors, setErrors] = useState<ReturnType<typeof billFormErrors>>({});
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reset = () => {
    setForm(billFormOf(bill));
    setSetAsideTouched(false);
    setErrors({});
    setSubmitError(undefined);
  };
  // Each opening starts from the Bill as it is now.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }

  const today = todayCalendarDay();
  const month = calendarDayMonth(today);
  const { hint, setAside: defaultText } = formFigures(form, {
    freeMoney,
    projectedFrom,
    isEdit,
    month,
    setAsideTouched,
  });
  const shown = { ...form, setAside: defaultText };
  const replaces = replacedEditedCount(
    form,
    bill?.cadence,
    editedUpcomingCount,
    today,
  );

  const update = (change: Partial<BillForm>) => {
    setForm((current) => ({ ...current, ...change }));
    setErrors({});
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && isSubmitting) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const found = billFormErrors(
      shown,
      isEdit,
      today,
      freeMoney,
      formatCurrency,
    );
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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? COPY.editTitle : COPY.newTitle}</DialogTitle>
          {!isEdit && (
            <DialogDescription>{COPY.newDescription}</DialogDescription>
          )}
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
        >
          <BillNameAmountFields
            idPrefix={baseId}
            name={form.name}
            amount={form.amount}
            nameError={errors.name}
            amountError={errors.amount}
            hint={hint}
            onNameChange={(name) => {
              update({ name });
            }}
            onAmountChange={(amount) => {
              update({ amount });
            }}
          />
          <BillFixedField
            id={`${baseId}-fixed`}
            isFixed={form.isFixed}
            onIsFixedChange={(isFixed) => {
              update({ isFixed });
            }}
          />
          <BillScheduleFields
            idPrefix={baseId}
            note={
              replaces > 0
                ? COPY.replacesEdited({ count: replaces })
                : undefined
            }
            repeat={form.repeat}
            firstDue={form.firstDue}
            secondDay={form.secondDay}
            firstDueError={errors.firstDue}
            secondDayError={errors.secondDay}
            onRepeatChange={(repeat) => {
              update({ repeat });
            }}
            onFirstDueChange={(firstDue) => {
              update({ firstDue });
            }}
            onSecondDayChange={(secondDay) => {
              update({ secondDay });
            }}
          />
          {!isEdit && (
            <GoalFormField
              id={`${baseId}-set-aside`}
              label={COPY.setAsideLabel}
              optional
              currency
              emptyIsZero
              value={defaultText}
              error={errors.setAside}
              onValueChange={(setAside) => {
                setSetAsideTouched(true);
                update({ setAside });
              }}
            />
          )}
          <ExpensePaidFromField
            accounts={accounts}
            cards={cards}
            paidFrom={form.paidFrom}
            onPaidFromChange={(paidFrom) => {
              update({ paidFrom });
            }}
          />
          <NoteSlot>
            {submitError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            )}
          </NoteSlot>
          <BillDialogFooter
            isEdit={isEdit}
            isSubmitting={isSubmitting}
            onCancel={() => {
              handleOpenChange(false);
            }}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
