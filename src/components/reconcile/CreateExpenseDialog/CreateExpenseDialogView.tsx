"use client";

import { type ReactNode, useId } from "react";

import { ExpenseFixedField } from "@/components/expenses/ExpenseFixedField";
import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";
import { CardBillPrompt } from "@/components/reconcile/CreateExpenseDialog/CardBillPrompt";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CardBillMatch } from "@/lib/credit-cards/card-bill";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

export interface CreateExpenseDialogViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onIsFixedChange: (isFixed: boolean) => void;
  onNameChange: (value: string) => void;
  cardId: string | undefined;
  /** The name reads like a card's bill; undefined to show no prompt. */
  cardBill?: CardBillMatch;
  /** The card form, shown on top of this one. */
  cardDialog?: ReactNode;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  onAddAsCard: () => void;
  onAddCard: () => void;
  onCardIdChange: (cardId: string | undefined) => void;
  onDismissCardBill: () => void;
  typicalAmount: string;
  onTypicalAmountChange: (value: string) => void;
  nameError: string | undefined;
  typicalAmountError: string | undefined;
  submitError: string | undefined;
  onSubmit: () => void;
  isFixed: boolean;
  isSubmitting: boolean;
}

export function CreateExpenseDialogView({
  open,
  onOpenChange,
  name,
  onIsFixedChange,
  onNameChange,
  cardId,
  cardBill,
  cardDialog,
  cards,
  onAddAsCard,
  onAddCard,
  onCardIdChange,
  onDismissCardBill,
  typicalAmount,
  onTypicalAmountChange,
  nameError,
  typicalAmountError,
  submitError,
  onSubmit,
  isFixed,
  isSubmitting,
}: CreateExpenseDialogViewProps) {
  const baseId = useId();
  const nameInputId = `${baseId}-name`;
  const nameErrorId = `${baseId}-name-error`;
  const amountInputId = `${baseId}-amount`;
  const amountErrorId = `${baseId}-amount-error`;

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && isSubmitting) return;
        onOpenChange(isOpen);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{CREATE_EXPENSE_DIALOG_COPY.title}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex flex-col gap-4 py-2">
            {/* Name field */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={nameInputId}
                className="text-sm font-medium leading-none"
              >
                {CREATE_EXPENSE_DIALOG_COPY.nameLabel}
              </label>
              <input
                id={nameInputId}
                type="text"
                value={name}
                onChange={(e) => {
                  onNameChange(e.target.value);
                }}
                placeholder={CREATE_EXPENSE_DIALOG_COPY.namePlaceholder}
                aria-invalid={nameError !== undefined}
                aria-describedby={nameError ? nameErrorId : undefined}
                className="flex h-8 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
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

            {cardBill !== undefined && (
              <CardBillPrompt
                match={cardBill}
                onAddAsCard={onAddAsCard}
                onDismiss={onDismissCardBill}
              />
            )}

            {/* Monthly amount field */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={amountInputId}
                className="text-sm font-medium leading-none"
              >
                {isFixed
                  ? CREATE_EXPENSE_DIALOG_COPY.amountLabel
                  : CREATE_EXPENSE_DIALOG_COPY.amountLabelVaries}
              </label>
              <input
                id={amountInputId}
                type="number"
                min="0.01"
                step="0.01"
                value={typicalAmount}
                onChange={(e) => {
                  onTypicalAmountChange(e.target.value);
                }}
                placeholder={CREATE_EXPENSE_DIALOG_COPY.amountPlaceholder}
                aria-invalid={typicalAmountError !== undefined}
                aria-describedby={
                  typicalAmountError ? amountErrorId : undefined
                }
                className="flex h-8 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
              {typicalAmountError !== undefined && (
                <p
                  id={amountErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {typicalAmountError}
                </p>
              )}
            </div>

            <ExpenseFixedField
              isFixed={isFixed}
              isOnCard={cardId !== undefined}
              onIsFixedChange={onIsFixedChange}
            />

            <ExpensePaidFromField
              cardId={cardId}
              cards={cards}
              onAddCard={onAddCard}
              onCardIdChange={onCardIdChange}
            />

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
              onClick={() => {
                onOpenChange(false);
              }}
              disabled={isSubmitting}
            >
              {CREATE_EXPENSE_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? CREATE_EXPENSE_DIALOG_COPY.creatingButton
                : CREATE_EXPENSE_DIALOG_COPY.submitButton}
            </Button>
          </DialogFooter>
        </form>
        {cardDialog}
      </DialogContent>
    </Dialog>
  );
}
