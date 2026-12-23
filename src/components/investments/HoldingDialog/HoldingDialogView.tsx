"use client";

import { CurrencyInput } from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { HOLDING_DIALOG_COPY } from "@/components/investments/HoldingDialog/HoldingDialog.copy";
import { HoldingSettlementField } from "@/components/investments/HoldingSettlementField";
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
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface HoldingDialogViewProps {
  /** The cash accounts a holding can settle through; undefined until loaded. */
  accounts: ReconciliationAccount[] | undefined;
  /**
   * The holding's value now, offered only when adding one (#1132); leave
   * `onCurrentValueChange` out to hide the field.
   */
  currentValue?: number;
  /** The holding is already added: its name and target can't change here. */
  isHoldingSaved?: boolean;
  /** Nothing more can be saved; only closing is left. */
  isSaveBlocked?: boolean;
  isSubmitting?: boolean;
  name: string;
  nameError?: string;
  onClose: () => void;
  onCurrentValueChange?: (amount: number | undefined) => void;
  onNameChange: (value: string) => void;
  onSettlementAccountChange: (accountId: string | undefined) => void;
  onSubmit: () => void;
  onTargetPercentChange: (value: string) => void;
  /** Undefined for the account Reconcile chooses. */
  settlementAccountId: string | undefined;
  submitError?: string;
  targetPercent: string;
  targetPercentError?: string;
  title: string;
}

export function HoldingDialogView({
  accounts,
  currentValue,
  isHoldingSaved = false,
  isSaveBlocked = false,
  isSubmitting = false,
  name,
  nameError,
  onClose,
  onCurrentValueChange,
  onNameChange,
  onSettlementAccountChange,
  onSubmit,
  onTargetPercentChange,
  settlementAccountId,
  submitError,
  targetPercent,
  targetPercentError,
  title,
}: HoldingDialogViewProps) {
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
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="holding-name">
                  {HOLDING_DIALOG_COPY.nameLabel}
                </Label>
                <Input
                  id="holding-name"
                  disabled={isSubmitting || isHoldingSaved}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    onNameChange(e.target.value);
                  }}
                  placeholder={HOLDING_DIALOG_COPY.namePlaceholder}
                  aria-invalid={nameError !== undefined}
                  aria-describedby={
                    nameError !== undefined ? "holding-name-error" : undefined
                  }
                />
                {nameError !== undefined && (
                  <p
                    id="holding-name-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="holding-target-percent">
                  {HOLDING_DIALOG_COPY.targetPercentLabel}
                </Label>
                <Input
                  id="holding-target-percent"
                  disabled={isSubmitting || isHoldingSaved}
                  type="text"
                  inputMode="decimal"
                  value={targetPercent}
                  onChange={(e) => {
                    onTargetPercentChange(e.target.value);
                  }}
                  placeholder={HOLDING_DIALOG_COPY.targetPercentPlaceholder}
                  aria-invalid={targetPercentError !== undefined}
                  aria-describedby={
                    targetPercentError !== undefined
                      ? "holding-target-percent-error"
                      : undefined
                  }
                />
                {targetPercentError !== undefined && (
                  <p
                    id="holding-target-percent-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {targetPercentError}
                  </p>
                )}
              </div>

              <HoldingSettlementField
                accounts={accounts}
                disabled={isSubmitting || isHoldingSaved}
                onSettlementAccountChange={onSettlementAccountChange}
                settlementAccountId={settlementAccountId}
              />

              {onCurrentValueChange !== undefined && (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="holding-current-value" optional>
                    {HOLDING_DIALOG_COPY.currentValueLabel}
                  </FieldLabel>
                  <CurrencyInput
                    id="holding-current-value"
                    amount={currentValue}
                    nonNegative
                    disabled={isSubmitting || isSaveBlocked}
                    aria-describedby="holding-current-value-hint"
                    onAmountChange={onCurrentValueChange}
                  />
                  <p
                    id="holding-current-value-hint"
                    className="text-sm text-muted-foreground"
                  >
                    {HOLDING_DIALOG_COPY.currentValueHint}
                  </p>
                </div>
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
                onClick={onClose}
              >
                {HOLDING_DIALOG_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting || isSaveBlocked}>
                {isSubmitting
                  ? HOLDING_DIALOG_COPY.savingButton
                  : HOLDING_DIALOG_COPY.saveButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
