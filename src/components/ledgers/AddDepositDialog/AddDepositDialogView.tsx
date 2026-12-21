"use client";

import { type ReactNode, useId } from "react";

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
  date: string;
  onDateChange: (value: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  amountError: string | undefined;
  descriptionError: string | undefined;
  submitError: string | undefined;
  onSubmit: () => void;
  /** The "For" field, when the ledger has goals a deposit can be for. */
  goalField?: ReactNode;
}

export function AddDepositDialogView({
  open,
  onClose,
  isSubmitting,
  date,
  onDateChange,
  amount,
  onAmountChange,
  description,
  onDescriptionChange,
  amountError,
  descriptionError,
  submitError,
  onSubmit,
  goalField,
}: AddDepositDialogViewProps) {
  const baseId = useId();
  const dateInputId = `${baseId}-date`;
  const amountInputId = `${baseId}-amount`;
  const amountErrorId = `${baseId}-amount-error`;
  const descriptionInputId = `${baseId}-description`;
  const descriptionErrorId = `${baseId}-description-error`;

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && isSubmitting) return;
        if (!isOpen) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ADD_DEPOSIT_DIALOG_COPY.title}</DialogTitle>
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
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={amountInputId}>
                {ADD_DEPOSIT_DIALOG_COPY.amountLabel}
              </Label>
              <Input
                id={amountInputId}
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  onAmountChange(e.target.value);
                }}
                placeholder={ADD_DEPOSIT_DIALOG_COPY.amountPlaceholder}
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
              <Label htmlFor={descriptionInputId}>
                {ADD_DEPOSIT_DIALOG_COPY.descriptionLabel}
              </Label>
              <Input
                id={descriptionInputId}
                type="text"
                value={description}
                onChange={(e) => {
                  onDescriptionChange(e.target.value);
                }}
                placeholder={ADD_DEPOSIT_DIALOG_COPY.descriptionPlaceholder}
                aria-invalid={descriptionError !== undefined}
                aria-describedby={
                  descriptionError ? descriptionErrorId : undefined
                }
              />
              {descriptionError !== undefined && (
                <p
                  id={descriptionErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {descriptionError}
                </p>
              )}
            </div>
            {goalField}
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
