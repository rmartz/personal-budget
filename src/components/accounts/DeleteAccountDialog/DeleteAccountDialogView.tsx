"use client";

import { AccountReferencesNote } from "@/components/accounts/AccountReferencesNote";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog/DeleteAccountDialog.copy";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AccountReferences } from "@/lib/accounts/account-roles";

export interface DeleteAccountDialogViewProps {
  accountName: string;
  deleteError: string | undefined;
  isDeleting: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /**
   * What names the account, which the delete sets back to any account of its
   * type. Undefined until the expenses and cards load.
   */
  references: AccountReferences | undefined;
}

export function DeleteAccountDialogView({
  accountName,
  deleteError,
  isDeleting,
  onConfirm,
  onOpenChange,
  open,
  references,
}: DeleteAccountDialogViewProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogTitle>{DELETE_ACCOUNT_DIALOG_COPY.title}</DialogTitle>
          <p className="mt-3 text-sm text-muted-foreground">
            {DELETE_ACCOUNT_DIALOG_COPY.message(accountName)}
          </p>
          <div className="mt-3">
            <AccountReferencesNote change="delete" references={references} />
          </div>

          {deleteError !== undefined && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {deleteError}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => {
                onOpenChange(false);
              }}
            >
              {DELETE_ACCOUNT_DIALOG_COPY.cancelButton}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={onConfirm}
            >
              {isDeleting
                ? DELETE_ACCOUNT_DIALOG_COPY.deletingButton
                : DELETE_ACCOUNT_DIALOG_COPY.confirmButton}
            </Button>
          </div>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
