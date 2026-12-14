"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CreditCardInput } from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

import { CREDIT_CARD_DIALOG_COPY as COPY } from "./CreditCardDialog.copy";

export interface CreditCardDialogProps {
  /** The card to edit; absent to add one. Key the dialog by it. */
  card?: CreditCard;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: CreditCardInput) => Promise<unknown>;
  open: boolean;
}

export function CreditCardDialog({
  card,
  onOpenChange,
  onSubmit,
  open,
}: CreditCardDialogProps) {
  const nameId = useId();
  const [name, setName] = useState(card?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName(card?.name ?? "");
      setNameError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    const trimmed = name.trim();
    setNameError(trimmed === "" ? COPY.nameRequiredError : undefined);
    if (trimmed === "") return;

    setIsSubmitting(true);
    try {
      await onSubmit({ name: trimmed });
      setName(card === undefined ? "" : trimmed);
      onOpenChange(false);
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <DialogRoot open={open} onOpenChange={handleOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>
            {card === undefined ? COPY.addTitle : COPY.editTitle}
          </DialogTitle>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-1.5">
              <Label htmlFor={nameId}>{COPY.nameLabel}</Label>
              <Input
                id={nameId}
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
                placeholder={COPY.namePlaceholder}
                aria-invalid={nameError !== undefined}
                aria-describedby={
                  nameError !== undefined ? `${nameId}-error` : undefined
                }
              />
              {nameError !== undefined && (
                <p
                  id={`${nameId}-error`}
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {nameError}
                </p>
              )}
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
                onClick={() => {
                  handleOpenChange(false);
                }}
              >
                {COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? COPY.submittingButton : COPY.submitButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
