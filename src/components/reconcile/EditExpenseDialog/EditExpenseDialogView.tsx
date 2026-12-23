"use client";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { ExpenseFixedField } from "@/components/expenses/ExpenseFixedField";
import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";
import { EDIT_EXPENSE_DIALOG_COPY } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialog.copy";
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
import type { ExpensePaidFrom } from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface EditExpenseDialogViewProps {
  /** Undefined until the accounts load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  isFixed: boolean;
  isSubmitting: boolean;
  name: string;
  nameError: string | undefined;
  onIsFixedChange: (isFixed: boolean) => void;
  onNameChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onPaidFromChange: (paidFrom: ExpensePaidFrom) => void;
  onSubmit: () => void;
  onTypicalAmountChange: (value: string) => void;
  open: boolean;
  paidFrom: ExpensePaidFrom;
  submitError: string | undefined;
  typicalAmount: string;
  typicalAmountError: string | undefined;
}

export function EditExpenseDialogView({
  accounts,
  cards,
  isFixed,
  isSubmitting,
  name,
  nameError,
  onIsFixedChange,
  onNameChange,
  onOpenChange,
  onPaidFromChange,
  onSubmit,
  onTypicalAmountChange,
  open,
  paidFrom,
  submitError,
  typicalAmount,
  typicalAmountError,
}: EditExpenseDialogViewProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogTitle>{EDIT_EXPENSE_DIALOG_COPY.title}</DialogTitle>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-expense-name">
                  {EDIT_EXPENSE_DIALOG_COPY.nameLabel}
                </Label>
                <Input
                  id="edit-expense-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    onNameChange(e.target.value);
                  }}
                  placeholder={EDIT_EXPENSE_DIALOG_COPY.namePlaceholder}
                  aria-invalid={nameError !== undefined}
                  aria-describedby={
                    nameError !== undefined
                      ? "edit-expense-name-error"
                      : undefined
                  }
                />
                {nameError !== undefined && (
                  <p
                    id="edit-expense-name-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-expense-amount">
                  {isFixed
                    ? EDIT_EXPENSE_DIALOG_COPY.amountLabel
                    : EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries}
                </Label>
                <CurrencyInput
                  id="edit-expense-amount"
                  nonNegative
                  amount={amountFromText(typicalAmount)}
                  onAmountChange={(next) => {
                    onTypicalAmountChange(textFromAmount(next));
                  }}
                  aria-invalid={typicalAmountError !== undefined}
                  aria-describedby={
                    typicalAmountError !== undefined
                      ? "edit-expense-amount-error"
                      : undefined
                  }
                />
                {typicalAmountError !== undefined && (
                  <p
                    id="edit-expense-amount-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {typicalAmountError}
                  </p>
                )}
              </div>

              <ExpenseFixedField
                isFixed={isFixed}
                isOnCard={paidFrom.kind === "card"}
                onIsFixedChange={onIsFixedChange}
              />

              <ExpensePaidFromField
                accounts={accounts}
                cards={cards}
                onPaidFromChange={onPaidFromChange}
                paidFrom={paidFrom}
              />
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
                  onOpenChange(false);
                }}
              >
                {EDIT_EXPENSE_DIALOG_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? EDIT_EXPENSE_DIALOG_COPY.savingButton
                  : EDIT_EXPENSE_DIALOG_COPY.submitButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
