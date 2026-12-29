"use client";

import { useId, useState } from "react";

import {
  type BillForm,
  billFormErrors,
  billFormOf,
  billInputOf,
  formAmount,
  formCadence,
} from "@/components/bills/BillDialog/bill-form";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { BillScheduleFields } from "@/components/bills/BillDialog/BillScheduleFields";
import { amountFromText, textFromAmount } from "@/components/currency-input";
import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { defaultSetAside, fundingHint } from "@/lib/bills/bill-funding";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import {
  calendarDayMonth,
  formatIsoMonthName,
  shiftIsoMonth,
  todayCalendarDay,
} from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency, formatWholeCurrency } from "@/lib/formatters";

export interface BillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The Bill being edited; leave it out to add one. */
  bill?: BillInput;
  /**
   * When editing: what the Bill will hold when next month begins
   * (`billRowFacts`), which its "About … a month" projects from.
   */
  heldNextMonth?: number;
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
  heldNextMonth,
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
  const cadence = formCadence(form);
  const amount = formAmount(form);
  const defaultText =
    isEdit ||
    setAsideTouched ||
    cadence === undefined ||
    amount === undefined ||
    freeMoney === undefined
      ? form.setAside
      : textFromAmount(defaultSetAside(cadence, amount, month, freeMoney));
  const shown = { ...form, setAside: defaultText };
  const hint =
    cadence === undefined || amount === undefined
      ? undefined
      : isEdit
        ? fundingHint(
            cadence,
            amount,
            heldNextMonth ?? 0,
            shiftIsoMonth(month, 1),
          )
        : fundingHint(cadence, amount, amountFromText(defaultText) ?? 0, month);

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
          <GoalFormField
            id={`${baseId}-name`}
            label={COPY.nameLabel}
            placeholder={COPY.namePlaceholder}
            value={form.name}
            error={errors.name}
            onValueChange={(name) => {
              update({ name });
            }}
          />
          <GoalFormField
            id={`${baseId}-amount`}
            label={COPY.amountLabel}
            currency
            value={form.amount}
            error={errors.amount}
            note={
              hint !== undefined && (
                <p role="status" className="text-xs text-muted-foreground">
                  {COPY.aboutMonthly({
                    amount: formatWholeCurrency(hint.amount),
                  })}
                </p>
              )
            }
            onValueChange={(value) => {
              update({ amount: value });
            }}
          />
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <input
                id={`${baseId}-fixed`}
                type="checkbox"
                checked={form.isFixed}
                aria-describedby={`${baseId}-fixed-hint`}
                className="size-4 accent-primary"
                onChange={(e) => {
                  update({ isFixed: e.target.checked });
                }}
              />
              <Label htmlFor={`${baseId}-fixed`}>{COPY.fixedLabel}</Label>
            </div>
            <p
              id={`${baseId}-fixed-hint`}
              className="text-xs text-muted-foreground"
            >
              {COPY.fixedHint}
            </p>
          </div>
          <BillScheduleFields
            idPrefix={baseId}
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
              value={defaultText}
              error={errors.setAside}
              note={
                hint?.untilMonth !== undefined &&
                hint.thenAmount !== undefined && (
                  <p role="status" className="text-xs text-muted-foreground">
                    {COPY.setAsideSpread({
                      amount: formatCurrency(hint.amount),
                      month: formatIsoMonthName(hint.untilMonth),
                      then: formatCurrency(hint.thenAmount),
                    })}
                  </p>
                )
              }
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
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                handleOpenChange(false);
              }}
            >
              {COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? COPY.savingButton
                : isEdit
                  ? COPY.saveButton
                  : COPY.createButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
