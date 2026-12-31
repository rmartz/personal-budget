"use client";

import { type ReactNode, useId } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import type { ExpenseSpend } from "@/components/ledger-transactions/expense-spend";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { SpendOutcomeNote } from "@/components/spend-outcome/SpendOutcomeNote";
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
import { Textarea } from "@/components/ui/textarea";

export interface EditTransactionDialogViewProps {
  open: boolean;
  onClose: () => void;
  isSubmitting: boolean;
  date: string;
  onDateChange: (value: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  dateError: string | undefined;
  amountError: string | undefined;
  descriptionError: string | undefined;
  /** The description's placeholder, when not the usual example. */
  descriptionPlaceholder?: string;
  /** A deposit's description may be left blank, for its default (#1015). */
  descriptionOptional?: boolean;
  submitError: string | undefined;
  onSubmit: () => void;
  /**
   * The "From budget" field, for an expense that can be spent from one, or
   * the "For" field, for a deposit that can be for a goal.
   */
  linkField?: ReactNode;
  /** The one-off checkbox (#849), for a deposit for all goals. */
  oneOffField?: ReactNode;
  /**
   * What an edited expense does past its Ledger and Budget (#1250), or an
   * edited deposit to its Ledger's cash (#1264).
   */
  spend?: Pick<ExpenseSpend, "budgetName" | "budgetNextOn" | "outcome">;
  /** A Bill's later payments take the amount entered (`laterPaymentsFollow`). */
  billFollows?: boolean;
}

export function EditTransactionDialogView({
  open,
  onClose,
  isSubmitting,
  date,
  onDateChange,
  amount,
  onAmountChange,
  description,
  onDescriptionChange,
  notes,
  onNotesChange,
  billFollows = false,
  dateError,
  amountError,
  descriptionError,
  descriptionPlaceholder = EDIT_TRANSACTION_DIALOG_COPY.descriptionPlaceholder,
  descriptionOptional = false,
  submitError,
  onSubmit,
  linkField,
  oneOffField,
  spend,
}: EditTransactionDialogViewProps) {
  const baseId = useId();
  const dateInputId = `${baseId}-date`;
  const dateErrorId = `${baseId}-date-error`;
  const amountInputId = `${baseId}-amount`;
  const amountErrorId = `${baseId}-amount-error`;
  const descriptionInputId = `${baseId}-description`;
  const descriptionErrorId = `${baseId}-description-error`;
  const notesInputId = `${baseId}-notes`;
  const spendNoteId = `${baseId}-spend-note`;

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
          <DialogTitle>{EDIT_TRANSACTION_DIALOG_COPY.title}</DialogTitle>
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
                {EDIT_TRANSACTION_DIALOG_COPY.dateLabel}
              </Label>
              <Input
                id={dateInputId}
                type="date"
                required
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
                {EDIT_TRANSACTION_DIALOG_COPY.amountLabel}
              </Label>
              <CurrencyInput
                id={amountInputId}
                nonNegative
                amount={amountFromText(amount)}
                onAmountChange={(next) => {
                  onAmountChange(textFromAmount(next));
                }}
                aria-invalid={amountError !== undefined}
                aria-describedby={
                  [
                    amountError ? amountErrorId : undefined,
                    spend === undefined ? undefined : spendNoteId,
                  ]
                    .filter((id) => id !== undefined)
                    .join(" ") || undefined
                }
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
              <FieldLabel
                htmlFor={descriptionInputId}
                optional={descriptionOptional}
              >
                {EDIT_TRANSACTION_DIALOG_COPY.descriptionLabel}
              </FieldLabel>
              <Input
                id={descriptionInputId}
                type="text"
                value={description}
                onChange={(e) => {
                  onDescriptionChange(e.target.value);
                }}
                placeholder={descriptionPlaceholder}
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
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={notesInputId} optional>
                {EDIT_TRANSACTION_DIALOG_COPY.notesLabel}
              </FieldLabel>
              <Textarea
                id={notesInputId}
                rows={3}
                value={notes}
                onChange={(e) => {
                  onNotesChange(e.target.value);
                }}
                placeholder={EDIT_TRANSACTION_DIALOG_COPY.notesPlaceholder}
              />
            </div>
            {linkField}
            {oneOffField}
            {/* After the fields it is about, so a note never moves them. */}
            <NoteSlot>
              {billFollows && (
                <p className="text-xs text-muted-foreground">
                  {EDIT_TRANSACTION_DIALOG_COPY.billFollowsNote}
                </p>
              )}
              {spend !== undefined && (
                <SpendOutcomeNote
                  id={spendNoteId}
                  outcome={spend.outcome}
                  budgetName={spend.budgetName}
                  budgetNextOn={spend.budgetNextOn}
                />
              )}
              {submitError !== undefined && (
                <p role="alert" className="text-xs text-destructive">
                  {submitError}
                </p>
              )}
            </NoteSlot>
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              {EDIT_TRANSACTION_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? EDIT_TRANSACTION_DIALOG_COPY.submittingButton
                : EDIT_TRANSACTION_DIALOG_COPY.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
