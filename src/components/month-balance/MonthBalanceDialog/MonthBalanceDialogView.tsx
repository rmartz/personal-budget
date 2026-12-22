"use client";

import { useId } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { MONTH_BALANCE_DIALOG_COPY as COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";

/** One amount the dialog edits, such as a card's statement balance. */
export interface MonthBalanceFieldView {
  amount: number | undefined;
  /** Why the amount can't be saved as it is. */
  error?: string;
  key: string;
  label: string;
  /** Refuse a negative amount, as Add holding's current value does. */
  nonNegative?: boolean;
  /** May be left blank; blanking a recorded amount clears it. */
  optional?: boolean;
}

export interface MonthBalanceDialogViewProps {
  fields: MonthBalanceFieldView[];
  /** Nothing more can be saved; only closing is left. */
  isSaveBlocked?: boolean;
  isSubmitting?: boolean;
  /** The stored amounts couldn't be loaded, so the fields start blank. */
  loadFailed?: boolean;
  /** The month the balances are for, written out ("December 2026"). */
  monthLabel: string;
  onAmountChange: (key: string, amount: number | undefined) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitError?: string;
  title: string;
}

export function MonthBalanceDialogView({
  fields,
  isSaveBlocked = false,
  isSubmitting = false,
  loadFailed = false,
  monthLabel,
  onAmountChange,
  onClose,
  onSubmit,
  submitError,
  title,
}: MonthBalanceDialogViewProps) {
  const id = useId();

  return (
    <DialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{COPY.hint(monthLabel)}</DialogDescription>
          {loadFailed && (
            <p className="mt-2 text-sm text-muted-foreground">
              {COPY.loadFailedNote}
            </p>
          )}
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              {fields.map((field) => (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <FieldLabel
                    htmlFor={`${id}-${field.key}`}
                    optional={field.optional}
                  >
                    {field.label}
                  </FieldLabel>
                  <CurrencyInput
                    id={`${id}-${field.key}`}
                    aria-invalid={field.error !== undefined}
                    aria-describedby={
                      field.error === undefined
                        ? undefined
                        : `${id}-${field.key}-error`
                    }
                    amount={field.amount}
                    nonNegative={field.nonNegative}
                    disabled={isSubmitting || isSaveBlocked}
                    onAmountChange={(amount) => {
                      onAmountChange(field.key, amount);
                    }}
                  />
                  {field.error !== undefined && (
                    <p
                      id={`${id}-${field.key}-error`}
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {field.error}
                    </p>
                  )}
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
                {COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting || isSaveBlocked}>
                {isSubmitting ? COPY.savingButton : COPY.saveButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
