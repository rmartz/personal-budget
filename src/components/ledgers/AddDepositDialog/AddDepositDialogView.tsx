"use client";

import { type ReactNode, useId } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AddDepositDialogViewProps {
  open: boolean;
  onClose: () => void;
  isSubmitting: boolean;
  /** The Ledger's name, so the title says where the deposit goes (#1208). */
  ledgerName?: string;
  date: string;
  onDateChange: (value: string) => void;
  dateError: string | undefined;
  amount: string;
  onAmountChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  amountError: string | undefined;
  submitError: string | undefined;
  onSubmit: () => void;
  /** The "For" field, when the ledger has goals a deposit can be for. */
  goalField?: ReactNode;
  /** The one-off checkbox (#849), while the deposit is for all goals. */
  oneOffField?: ReactNode;
}

export function AddDepositDialogView({
  open,
  onClose,
  isSubmitting,
  ledgerName,
  date,
  onDateChange,
  dateError,
  amount,
  onAmountChange,
  description,
  onDescriptionChange,
  amountError,
  submitError,
  onSubmit,
  goalField,
  oneOffField,
}: AddDepositDialogViewProps) {
  const baseId = useId();
  const dateInputId = `${baseId}-date`;
  const dateErrorId = `${baseId}-date-error`;
  const amountInputId = `${baseId}-amount`;
  const amountErrorId = `${baseId}-amount-error`;
  const descriptionInputId = `${baseId}-description`;

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && isSubmitting) return;
        if (!isOpen) onClose();
      }}
    >
      <DialogContent
        // The date already reads today, so the amount is what is typed first
        // (#1208). Opened from page state rather than a Dialog.Trigger, the
        // dialog never learns it was opened by touch, so this applies on
        // phones as well.
        initialFocus={() => document.getElementById(amountInputId)}
      >
        <DialogHeader>
          {/* A long Ledger name breaks rather than widening the dialog. */}
          <DialogTitle className="wrap-anywhere">
            {ledgerName === undefined
              ? ADD_DEPOSIT_DIALOG_COPY.title
              : ADD_DEPOSIT_DIALOG_COPY.titleInLedger({ ledgerName })}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          noValidate
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={dateInputId}>
                {ADD_DEPOSIT_DIALOG_COPY.dateLabel}
              </Label>
              <Input
                id={dateInputId}
                type="date"
                value={date}
                onChange={(e) => {
                  onDateChange(e.target.value);
                }}
                aria-invalid={dateError !== undefined}
                aria-describedby={dateError ? dateErrorId : undefined}
              />
              {dateError !== undefined && (
                <p
                  id={dateErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {dateError}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={amountInputId}>
                {ADD_DEPOSIT_DIALOG_COPY.amountLabel}
              </Label>
              <CurrencyInput
                id={amountInputId}
                nonNegative
                amount={amountFromText(amount)}
                onAmountChange={(next) => {
                  onAmountChange(textFromAmount(next));
                }}
                aria-invalid={amountError !== undefined}
                aria-describedby={amountError ? amountErrorId : undefined}
              />
              {amountError !== undefined && (
                <p
                  id={amountErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {amountError}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={descriptionInputId} optional>
                {ADD_DEPOSIT_DIALOG_COPY.descriptionLabel}
              </FieldLabel>
              <Input
                id={descriptionInputId}
                type="text"
                value={description}
                onChange={(e) => {
                  onDescriptionChange(e.target.value);
                }}
                placeholder={ADD_DEPOSIT_DIALOG_COPY.defaultDescription}
              />
            </div>
            {goalField}
            {oneOffField}
            {submitError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            )}
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              {ADD_DEPOSIT_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? ADD_DEPOSIT_DIALOG_COPY.submittingButton
                : ADD_DEPOSIT_DIALOG_COPY.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
