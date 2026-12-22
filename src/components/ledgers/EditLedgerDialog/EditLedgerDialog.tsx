"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { EDIT_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { useStartingFields } from "@/components/ledgers/EditLedgerDialog/use-starting-fields";
import { StartingBalanceFields } from "@/components/ledgers/StartingBalanceFields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import type { UpdateLedgerInput } from "@/lib/types";

export interface EditLedgerDialogProps {
  ledgerId: string;
  initialName: string;
  initialCashCap: number | undefined;
  /**
   * Loads the starting balance's parts (#849) each time the dialog opens:
   * undefined once they can no longer change. Starting cash and Starting
   * invested show only when it gives parts.
   */
  loadStarting?: () => Promise<StartingParts | undefined>;
  onSave: (id: string, data: UpdateLedgerInput) => Promise<void>;
}

export function EditLedgerDialog({
  ledgerId,
  initialName,
  initialCashCap,
  loadStarting,
  onSave,
}: EditLedgerDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initialName);
  const [cashCapRaw, setCashCapRaw] = useState(
    initialCashCap !== undefined ? String(initialCashCap) : "",
  );
  const starting = useStartingFields(loadStarting);
  const [nameError, setNameError] = useState<string | undefined>();
  const [cashCapError, setCashCapError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputId = `edit-ledger-name-${ledgerId}`;
  const nameErrorId = `edit-ledger-name-error-${ledgerId}`;
  const cashCapInputId = `edit-ledger-cash-cap-${ledgerId}`;
  const cashCapErrorId = `edit-ledger-cash-cap-error-${ledgerId}`;

  const resetForm = () => {
    setName(initialName);
    setCashCapRaw(initialCashCap !== undefined ? String(initialCashCap) : "");
    setIsSubmitting(false);
    setNameError(undefined);
    setCashCapError(undefined);
    setSubmitError(undefined);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSubmitting) return;
    // Reset on open as well as close, so the form always starts from the
    // current props (e.g. after a save updates the parent's data).
    resetForm();
    setOpen(nextOpen);
    starting.reload(nextOpen);
  };

  const handleCancel = () => {
    handleOpenChange(false);
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(undefined);

    let valid = true;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError(EDIT_LEDGER_DIALOG_COPY.nameRequired);
      valid = false;
    } else {
      setNameError(undefined);
    }

    let cashCap: number | null = null;
    if (cashCapRaw.trim() !== "") {
      const parsed = Number(cashCapRaw);
      if (isNaN(parsed) || parsed <= 0) {
        setCashCapError(EDIT_LEDGER_DIALOG_COPY.cashCapInvalid);
        valid = false;
      } else {
        setCashCapError(undefined);
        cashCap = parsed;
      }
    } else {
      setCashCapError(undefined);
    }

    if (!valid) return;

    setIsSubmitting(true);
    try {
      // The starting balance is sent only when it changed, so a rename
      // never needs its month to be open.
      await onSave(ledgerId, {
        name: trimmedName,
        cashCap,
        ...starting.changes(),
      });
      // Close directly rather than via handleOpenChange(false) because the
      // guard there blocks close while isSubmitting is true, and isSubmitting
      // is still true here (the finally block resets it afterward).
      resetForm();
      setOpen(false);
    } catch {
      setSubmitError(EDIT_LEDGER_DIALOG_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`${EDIT_LEDGER_DIALOG_COPY.editButton} ${initialName}`}
          />
        }
      >
        <Pencil aria-hidden="true" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{EDIT_LEDGER_DIALOG_COPY.dialogTitle}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor={nameInputId}>
              {EDIT_LEDGER_DIALOG_COPY.nameLabel}
            </Label>
            <Input
              id={nameInputId}
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              placeholder={EDIT_LEDGER_DIALOG_COPY.namePlaceholder}
              aria-invalid={nameError !== undefined}
              aria-describedby={
                nameError !== undefined ? nameErrorId : undefined
              }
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
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor={cashCapInputId} optional>
              {EDIT_LEDGER_DIALOG_COPY.cashCapLabel}
            </FieldLabel>
            <CurrencyInput
              id={cashCapInputId}
              nonNegative
              amount={amountFromText(cashCapRaw)}
              onAmountChange={(next) => {
                setCashCapRaw(textFromAmount(next));
              }}
              aria-invalid={cashCapError !== undefined}
              aria-describedby={
                cashCapError !== undefined ? cashCapErrorId : undefined
              }
            />
            {cashCapError !== undefined && (
              <p
                id={cashCapErrorId}
                role="alert"
                className="text-xs text-destructive"
              >
                {cashCapError}
              </p>
            )}
          </div>
          {starting.shown && (
            <StartingBalanceFields
              idPrefix={`edit-ledger-${ledgerId}`}
              hint={EDIT_LEDGER_DIALOG_COPY.startingHint}
              cash={starting.cash}
              invested={starting.invested}
              disabled={isSubmitting}
              onCashChange={starting.setCash}
              onInvestedChange={starting.setInvested}
            />
          )}
          {submitError !== undefined && (
            <p role="alert" className="text-sm text-destructive">
              {submitError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              {EDIT_LEDGER_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {EDIT_LEDGER_DIALOG_COPY.saveButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
