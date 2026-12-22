"use client";

import { useState } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { UPDATE_BALANCE_DIALOG_COPY } from "@/components/month-balances/UpdateBalanceDialog/UpdateBalanceDialog.copy";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";

/** One balance the dialog enters, filled in with the month's stored value. */
export interface BalanceField {
  /** This month's stored value; undefined when none has been entered. */
  amount?: number;
  id: string;
  label: string;
}

export interface UpdateBalanceDialogProps {
  fields: BalanceField[];
  /** The month the balances are for, written out ("December 2026"). */
  month: string;
  /** The account, card or holding whose balances these are. */
  name: string;
  onClose: () => void;
  /**
   * Saves the fields changed here, each by id, undefined clearing one, as
   * Reconcile would. Fields left as they were aren't saved, so a value
   * stored meanwhile is never overwritten by what the dialog first showed.
   */
  onSubmit: (amounts: Record<string, number | undefined>) => Promise<unknown>;
}

/**
 * Enters this month's balances for one account, card or holding, outside
 * Reconcile (#993): each replaces the month's single stored value.
 */
export function UpdateBalanceDialog({
  fields,
  month,
  name,
  onClose,
  onSubmit,
}: UpdateBalanceDialogProps) {
  const [amounts, setAmounts] = useState<Record<string, number | undefined>>(
    () => Object.fromEntries(fields.map((field) => [field.id, field.amount])),
  );
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMonthClosed, setIsMonthClosed] = useState(false);
  const [submitError, setSubmitError] = useState<string>();

  async function handleSubmit() {
    if (isSubmitting || isMonthClosed) return;
    if (changed.size === 0) {
      onClose();
      return;
    }
    setIsSubmitting(true);
    setSubmitError(undefined);
    try {
      await onSubmit(
        Object.fromEntries([...changed].map((id) => [id, amounts[id]])),
      );
      onClose();
    } catch (error) {
      const monthClosed = error instanceof MonthClosedError;
      setIsMonthClosed(monthClosed);
      setSubmitError(
        monthClosed
          ? UPDATE_BALANCE_DIALOG_COPY.monthClosedError(month)
          : UPDATE_BALANCE_DIALOG_COPY.saveError,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <DialogRoot
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>{UPDATE_BALANCE_DIALOG_COPY.title(name)}</DialogTitle>
          <DialogDescription>
            {UPDATE_BALANCE_DIALOG_COPY.description(month)}
          </DialogDescription>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              {fields.map((field) => (
                <div key={field.id} className="flex flex-col gap-1.5">
                  <Label htmlFor={`balance-${field.id}`}>{field.label}</Label>
                  <CurrencyInput
                    id={`balance-${field.id}`}
                    amount={amounts[field.id]}
                    disabled={isSubmitting || isMonthClosed}
                    onAmountChange={(amount) => {
                      setAmounts((prev) => ({ ...prev, [field.id]: amount }));
                      setChanged((prev) => new Set(prev).add(field.id));
                    }}
                  />
                </div>
              ))}
            </div>

            {submitError !== undefined && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {submitError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={onClose}
              >
                {UPDATE_BALANCE_DIALOG_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting || isMonthClosed}>
                {isSubmitting
                  ? UPDATE_BALANCE_DIALOG_COPY.savingButton
                  : UPDATE_BALANCE_DIALOG_COPY.saveButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
