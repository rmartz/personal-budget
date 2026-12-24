"use client";

import { useId } from "react";

import { AdvancedSection } from "@/components/advanced-section/AdvancedSection";
import { CardAccountSelect } from "@/components/credit-cards/CreditCardDialog/CardAccountSelect";
import { CardDueDaySelect } from "@/components/credit-cards/CreditCardDialog/CardDueDaySelect";
import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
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
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

export interface CreditCardDialogViewProps {
  /** The cash accounts the card can name; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  /** The day of the month the statement is due; undefined for none. */
  dueDay: number | undefined;
  isEditing?: boolean;
  isSubmitting?: boolean;
  /** An add that may have been saved: only Try again (unchanged) or Cancel. */
  mustRetry?: boolean;
  name: string;
  nameError: string | undefined;
  onDueDayChange: (dueDay: number | undefined) => void;
  onNameChange: (name: string) => void;
  onOpenChange: (open: boolean) => void;
  onPayingAccountChange: (accountId: string | undefined) => void;
  onReserveAccountChange: (accountId: string | undefined) => void;
  onSubmit: () => void;
  open: boolean;
  /** Undefined for the Primary account. */
  payingAccountId: string | undefined;
  /** Undefined for any Savings account. */
  reserveAccountId: string | undefined;
  submitError: string | undefined;
}

export function CreditCardDialogView({
  accounts,
  dueDay,
  isEditing = false,
  isSubmitting = false,
  mustRetry = false,
  name,
  nameError,
  onDueDayChange,
  onNameChange,
  onOpenChange,
  onPayingAccountChange,
  onReserveAccountChange,
  onSubmit,
  open,
  payingAccountId,
  reserveAccountId,
  submitError,
}: CreditCardDialogViewProps) {
  const nameId = useId();
  const ofTier = (tier: ReconciliationAccountTier) =>
    (accounts ?? []).filter((a) => a.tier === tier);
  const everydayAccounts = ofTier(ReconciliationAccountTier.ShortTerm);
  const savingsAccounts = ofTier(ReconciliationAccountTier.Reserve);

  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>
            {isEditing ? COPY.editTitle : COPY.addTitle}
          </DialogTitle>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-1.5">
              <Label htmlFor={nameId}>{COPY.nameLabel}</Label>
              <Input
                id={nameId}
                type="text"
                value={name}
                disabled={isSubmitting || mustRetry}
                onChange={(e) => {
                  onNameChange(e.target.value);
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
            {accounts === undefined && (
              <p role="status" className="mt-4 text-sm text-muted-foreground">
                {COPY.accountsNotLoaded}
              </p>
            )}
            {/* Which account pays the statement, out of Advanced so it is seen (#1211). */}
            <div className="mt-4">
              <CardAccountSelect
                accounts={everydayAccounts}
                accountId={payingAccountId}
                anyAccountLabel={COPY.primaryAccountOption}
                disabled={isSubmitting || mustRetry}
                hint={COPY.payingHint}
                label={COPY.payingLabel}
                onAccountChange={onPayingAccountChange}
              />
            </div>
            <div className="mt-4">
              <AdvancedSection
                hasValue={
                  dueDay !== undefined || reserveAccountId !== undefined
                }
                hasError={false}
              >
                <CardDueDaySelect
                  disabled={isSubmitting || mustRetry}
                  dueDay={dueDay}
                  onDueDayChange={onDueDayChange}
                />
                {savingsAccounts.length > 0 && (
                  <CardAccountSelect
                    accounts={savingsAccounts}
                    accountId={reserveAccountId}
                    anyAccountLabel={COPY.anySavingsAccount}
                    disabled={isSubmitting || mustRetry}
                    hint={COPY.reserveHint}
                    label={COPY.reserveLabel}
                    onAccountChange={onReserveAccountChange}
                  />
                )}
              </AdvancedSection>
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
                {COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? COPY.submittingButton
                  : mustRetry
                    ? COPY.retryButton
                    : COPY.submitButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
