"use client";

import { useId, useState } from "react";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { CREATE_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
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
import type { CreateLedgerInput } from "@/lib/types";

export interface CreateLedgerDialogProps {
  open: boolean;
  onSubmit: (data: CreateLedgerInput) => Promise<void>;
  onClose: () => void;
  isSubmitting: boolean;
  /**
   * An attempt may have been saved (`useIdempotentCreate`): the fields are
   * locked and it can only be sent again unchanged, or cancelled.
   */
  mustRetry?: boolean;
}

export function CreateLedgerDialog({
  open,
  onSubmit,
  onClose,
  isSubmitting,
  mustRetry = false,
}: CreateLedgerDialogProps) {
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [startingCash, setStartingCash] = useState<number | undefined>();
  const [startingInvested, setStartingInvested] = useState<
    number | undefined
  >();
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const shownError = mustRetry
    ? CREATE_LEDGER_DIALOG_COPY.unclearError
    : submitError;

  const baseId = useId();
  const nameInputId = `${baseId}-name`;
  const nameErrorId = `${baseId}-name-error`;
  const cashInputId = `${baseId}-starting-cash`;
  const investedInputId = `${baseId}-starting-invested`;
  const startingHintId = `${baseId}-starting-hint`;

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    setNameError(undefined);
  };

  const handleClose = () => {
    setName("");
    setNameError(undefined);
    setStartingCash(undefined);
    setStartingInvested(undefined);
    setSubmitError(undefined);
    onClose();
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(undefined);

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setNameError(CREATE_LEDGER_DIALOG_COPY.nameRequiredError);
      return;
    }

    try {
      await onSubmit({
        name: trimmedName,
        ...(startingCash ? { startingCash } : {}),
        ...(startingInvested ? { startingInvested } : {}),
      });
      handleClose();
    } catch {
      setSubmitError(CREATE_LEDGER_DIALOG_COPY.submitError);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && isSubmitting) return;
        if (!isOpen) handleClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{CREATE_LEDGER_DIALOG_COPY.title}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={nameInputId}>
                {CREATE_LEDGER_DIALOG_COPY.nameLabel}
              </Label>
              <Input
                id={nameInputId}
                type="text"
                value={name}
                disabled={isSubmitting || mustRetry}
                onChange={handleNameChange}
                placeholder={CREATE_LEDGER_DIALOG_COPY.namePlaceholder}
                aria-invalid={nameError !== undefined}
                aria-describedby={nameError ? nameErrorId : undefined}
              />
              {nameError !== undefined && (
                <p
                  id={nameErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {nameError}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col justify-end gap-1.5">
                <FieldLabel htmlFor={cashInputId} optional>
                  {CREATE_LEDGER_DIALOG_COPY.startingCashLabel}
                </FieldLabel>
                <CurrencyInput
                  emptyIsZero
                  id={cashInputId}
                  amount={startingCash}
                  onAmountChange={setStartingCash}
                  nonNegative
                  disabled={isSubmitting || mustRetry}
                  aria-describedby={startingHintId}
                />
              </div>
              <div className="flex flex-col justify-end gap-1.5">
                <FieldLabel htmlFor={investedInputId} optional>
                  {CREATE_LEDGER_DIALOG_COPY.startingInvestedLabel}
                </FieldLabel>
                <CurrencyInput
                  emptyIsZero
                  id={investedInputId}
                  amount={startingInvested}
                  onAmountChange={setStartingInvested}
                  nonNegative
                  disabled={isSubmitting || mustRetry}
                  aria-describedby={startingHintId}
                />
              </div>
              <p
                id={startingHintId}
                className="col-span-2 text-xs text-muted-foreground"
              >
                {CREATE_LEDGER_DIALOG_COPY.startingHint}
              </p>
            </div>
            {shownError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {shownError}
              </p>
            )}
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              {CREATE_LEDGER_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? CREATE_LEDGER_DIALOG_COPY.createButton
                : mustRetry
                  ? CREATE_LEDGER_DIALOG_COPY.retryButton
                  : CREATE_LEDGER_DIALOG_COPY.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
