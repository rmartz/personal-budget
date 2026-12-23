"use client";

import { useState } from "react";

import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog/DeleteAccountDialog.copy";
import { DeleteAccountDialogView } from "@/components/accounts/DeleteAccountDialog/DeleteAccountDialogView";
import {
  accountReferences,
  ROLES_ON_DELETE,
} from "@/lib/accounts/account-roles";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";

export interface DeleteAccountDialogProps {
  /** The account to delete; the dialog is open while one is set. */
  account: ReconciliationAccount | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  /** Undefined until the expenses load. */
  expenses: ReconciliationExpense[] | undefined;
  onClose: () => void;
  onDelete: (id: string) => Promise<unknown>;
}

/** Confirms deleting an account, listing what it pays or holds first. */
export function DeleteAccountDialog({
  account,
  cards,
  expenses,
  onClose,
  onDelete,
}: DeleteAccountDialogProps) {
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleConfirm(): Promise<void> {
    if (account === undefined) return;
    setDeleteError(undefined);
    setIsDeleting(true);
    try {
      await onDelete(account.id);
      onClose();
    } catch {
      setDeleteError(DELETE_ACCOUNT_DIALOG_COPY.deleteError);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <DeleteAccountDialogView
      accountName={account?.name ?? ""}
      deleteError={deleteError}
      isDeleting={isDeleting}
      onConfirm={() => void handleConfirm()}
      onOpenChange={(open) => {
        if (!open && !isDeleting) {
          setDeleteError(undefined);
          onClose();
        }
      }}
      open={account !== undefined}
      references={
        account === undefined || expenses === undefined || cards === undefined
          ? undefined
          : accountReferences(account.id, ROLES_ON_DELETE, expenses, cards)
      }
    />
  );
}
