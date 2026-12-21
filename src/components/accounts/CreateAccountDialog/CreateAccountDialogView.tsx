"use client";

import { TIER_ORDER } from "@/components/accounts/account-type-counts";
import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { StartingBalanceField } from "@/components/accounts/CreateAccountDialog/StartingBalanceField";
import { TargetFloatField } from "@/components/accounts/TargetFloatField";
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
import { Select } from "@/components/ui/select";
import type { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";

// ReconciliationAccountTier is a string enum, so its values double as the
// <select> option values; this lookup narrows a raw option string back to the
// enum without an unsound `as` assertion. Only the cash tiers are offered:
// investment holdings are managed on /investments.
const TIERS_BY_VALUE: ReadonlyMap<string, ReconciliationAccountTier> = new Map(
  [...CASH_TIERS].map((tier) => [tier, tier]),
);

const TYPE_OPTIONS: Partial<Record<ReconciliationAccountTier, string>> =
  CREATE_ACCOUNT_DIALOG_COPY.typeOptions;

export interface CreateAccountDialogViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (value: string) => void;
  accountType: ReconciliationAccountTier | undefined;
  onAccountTypeChange: (value: ReconciliationAccountTier) => void;
  targetFloat: string;
  onTargetFloatChange: (value: string) => void;
  startingBalance: number | undefined;
  onStartingBalanceChange: (value: number | undefined) => void;
  nameError: string | undefined;
  accountTypeError: string | undefined;
  targetFloatError: string | undefined;
  submitError: string | undefined;
  onSubmit: () => void;
  isSubmitting: boolean;
  /** An add that may have been saved: only Try again (unchanged) or Cancel. */
  mustRetry?: boolean;
}

export function CreateAccountDialogView({
  open,
  onOpenChange,
  name,
  onNameChange,
  accountType,
  onAccountTypeChange,
  targetFloat,
  onTargetFloatChange,
  startingBalance,
  onStartingBalanceChange,
  nameError,
  accountTypeError,
  targetFloatError,
  submitError,
  onSubmit,
  isSubmitting,
  mustRetry = false,
}: CreateAccountDialogViewProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogTitle>{CREATE_ACCOUNT_DIALOG_COPY.title}</DialogTitle>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="create-account-name">
                  {CREATE_ACCOUNT_DIALOG_COPY.nameLabel}
                </Label>
                <Input
                  id="create-account-name"
                  type="text"
                  value={name}
                  disabled={isSubmitting || mustRetry}
                  onChange={(e) => {
                    onNameChange(e.target.value);
                  }}
                  placeholder={CREATE_ACCOUNT_DIALOG_COPY.namePlaceholder}
                  aria-invalid={nameError !== undefined}
                  aria-describedby={
                    nameError !== undefined
                      ? "create-account-name-error"
                      : undefined
                  }
                />
                {nameError !== undefined && (
                  <p
                    id="create-account-name-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {nameError}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="create-account-type">
                  {CREATE_ACCOUNT_DIALOG_COPY.typeLabel}
                </Label>
                <Select
                  id="create-account-type"
                  value={accountType ?? ""}
                  disabled={isSubmitting || mustRetry}
                  onChange={(e) => {
                    const tier = TIERS_BY_VALUE.get(e.target.value);
                    if (tier !== undefined) {
                      onAccountTypeChange(tier);
                    }
                  }}
                  aria-invalid={accountTypeError !== undefined}
                  aria-describedby={
                    accountTypeError !== undefined
                      ? "create-account-type-error"
                      : undefined
                  }
                >
                  <option value="" disabled>
                    {CREATE_ACCOUNT_DIALOG_COPY.typePlaceholder}
                  </option>
                  {TIER_ORDER.filter((tier) => CASH_TIERS.has(tier)).map(
                    (tier) => (
                      <option key={tier} value={tier}>
                        {TYPE_OPTIONS[tier]}
                      </option>
                    ),
                  )}
                </Select>
                {accountTypeError !== undefined && (
                  <p
                    id="create-account-type-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {accountTypeError}
                  </p>
                )}
              </div>
              <StartingBalanceField
                amount={startingBalance}
                disabled={isSubmitting || mustRetry}
                id="create-account-starting-balance"
                onAmountChange={onStartingBalanceChange}
              />
              <TargetFloatField
                disabled={isSubmitting || mustRetry}
                error={targetFloatError}
                id="create-account-target-float"
                onChange={onTargetFloatChange}
                value={targetFloat}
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
                {CREATE_ACCOUNT_DIALOG_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {mustRetry
                  ? CREATE_ACCOUNT_DIALOG_COPY.retryButton
                  : CREATE_ACCOUNT_DIALOG_COPY.submitButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
