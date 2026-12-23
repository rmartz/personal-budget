"use client";

import { TIER_ORDER } from "@/components/accounts/account-type-counts";
import { AccountReferencesNote } from "@/components/accounts/AccountReferencesNote";
import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog/EditAccountDialog.copy";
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
import type { AccountReferences } from "@/lib/accounts/account-roles";
import type { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

export interface EditAccountDialogViewProps {
  isSubmitting: boolean;
  name: string;
  nameError: string | undefined;
  onNameChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onSubmit: () => void;
  onTargetFloatChange: (value: string) => void;
  onTierChange: (value: ReconciliationAccountTier) => void;
  open: boolean;
  submitError: string | undefined;
  targetFloat: string;
  targetFloatError: string | undefined;
  tier: ReconciliationAccountTier;
  /**
   * Set when the chosen type gives up a role the account fills: what names it
   * for that role, undefined until the expenses and cards load.
   */
  tierChange?: { references: AccountReferences | undefined };
}

export function EditAccountDialogView({
  isSubmitting,
  name,
  nameError,
  onNameChange,
  onOpenChange,
  onSubmit,
  onTargetFloatChange,
  onTierChange,
  open,
  submitError,
  targetFloat,
  targetFloatError,
  tier,
  tierChange,
}: EditAccountDialogViewProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogTitle>{EDIT_ACCOUNT_DIALOG_COPY.title}</DialogTitle>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-account-name">
                  {EDIT_ACCOUNT_DIALOG_COPY.nameLabel}
                </Label>
                <Input
                  id="edit-account-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    onNameChange(e.target.value);
                  }}
                  placeholder={EDIT_ACCOUNT_DIALOG_COPY.namePlaceholder}
                  aria-invalid={nameError !== undefined}
                  aria-describedby={
                    nameError !== undefined
                      ? "edit-account-name-error"
                      : undefined
                  }
                />
                {nameError !== undefined && (
                  <p
                    id="edit-account-name-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-account-type">
                  {CREATE_ACCOUNT_DIALOG_COPY.typeLabel}
                </Label>
                <Select
                  id="edit-account-type"
                  value={tier}
                  onChange={(e) => {
                    const selected = TIER_ORDER[e.target.selectedIndex];
                    if (selected !== undefined) onTierChange(selected);
                  }}
                >
                  {TIER_ORDER.map((option) => (
                    <option key={option} value={option}>
                      {CREATE_ACCOUNT_DIALOG_COPY.typeOptions[option]}
                    </option>
                  ))}
                </Select>
                {tierChange !== undefined && (
                  <AccountReferencesNote
                    change="tierChange"
                    references={tierChange.references}
                  />
                )}
              </div>

              <TargetFloatField
                error={targetFloatError}
                id="edit-account-target-float"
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
                {EDIT_ACCOUNT_DIALOG_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? EDIT_ACCOUNT_DIALOG_COPY.savingButton
                  : EDIT_ACCOUNT_DIALOG_COPY.submitButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
