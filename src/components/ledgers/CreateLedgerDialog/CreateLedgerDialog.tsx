"use client";

import { useId, useState } from "react";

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
import { isUnclearFailure } from "@/lib/http/request-refused-error";
import type { CreateLedgerInput } from "@/lib/types";

export interface CreateLedgerDialogProps {
  open: boolean;
  onSubmit: (data: CreateLedgerInput) => Promise<void>;
  onClose: () => void;
  isSubmitting: boolean;
}

export function CreateLedgerDialog({
  open,
  onSubmit,
  onClose,
  isSubmitting,
}: CreateLedgerDialogProps) {
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  // A create that may have been saved can only be sent again unchanged, under
  // the same key, so the retry can't add a second ledger (#985).
  const [mustRetry, setMustRetry] = useState(false);

  const baseId = useId();
  const nameInputId = `${baseId}-name`;
  const nameErrorId = `${baseId}-name-error`;

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    setNameError(undefined);
  };

  const handleClose = () => {
    setName("");
    setNameError(undefined);
    setSubmitError(undefined);
    setMustRetry(false);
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
      await onSubmit({ name: trimmedName });
      handleClose();
    } catch (error) {
      const unclear = isUnclearFailure(error);
      setMustRetry(unclear);
      setSubmitError(
        unclear
          ? CREATE_LEDGER_DIALOG_COPY.unclearError
          : CREATE_LEDGER_DIALOG_COPY.submitError,
      );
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
                disabled={mustRetry}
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
