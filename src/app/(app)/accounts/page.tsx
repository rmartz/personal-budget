"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { AccountsView } from "@/components/accounts/AccountsView";
import type { CreateAccountInput } from "@/components/accounts/CreateAccountDialog";
import { CreateAccountDialog } from "@/components/accounts/CreateAccountDialog";
import { DeleteAccountDialog } from "@/components/accounts/DeleteAccountDialog";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog.copy";
import type { EditAccountInput } from "@/components/accounts/EditAccountDialog";
import { EditAccountDialog } from "@/components/accounts/EditAccountDialog";
import { CreditCardSection } from "@/components/credit-cards/CreditCardSection";
import {
  accountBalancesQueryKey,
  useAccountBalances,
} from "@/hooks/use-account-balances";
import { useAuth } from "@/hooks/use-auth";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useRecordKey } from "@/hooks/use-record-key";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import {
  createReconciliationAccount,
  deleteReconciliationAccount,
  updateReconciliationAccount,
} from "@/services/reconciliation-accounts";

export default function AccountsPage() {
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const accountsQuery = useReconciliationAccounts(uid);
  const { balances, error: balancesError } = useAccountBalances(uid);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  // Every attempt to add an account sends the same key, so a retry can't add
  // two.
  const newAccountKey = useRecordKey();
  const [editingAccount, setEditingAccount] = useState<
    ReconciliationAccount | undefined
  >(undefined);
  const [deletingAccount, setDeletingAccount] = useState<
    ReconciliationAccount | undefined
  >(undefined);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
  const [isDeleting, setIsDeleting] = useState(false);

  if (authLoading || !user) {
    return null;
  }

  async function handleCreateAccount(input: CreateAccountInput) {
    await createReconciliationAccount({
      id: newAccountKey.key,
      name: input.name,
      ...(input.startingBalance !== undefined
        ? {
            startingBalance: {
              amount: input.startingBalance,
              month: currentReconciliationMonth(),
            },
          }
        : {}),
      targetFloat: input.targetFloat,
      tier: input.type,
    });
    // The balances aren't live. The accounts and month are refreshed too,
    // in case their live updates have failed.
    for (const queryKey of [
      ["reconciliationAccounts", uid],
      ["reconciliation", uid],
      accountBalancesQueryKey(uid),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
    // Investments loads its figures once, so drop them to load afresh.
    void queryClient.resetQueries({ queryKey: ["investments-summary"] });
  }

  async function handleUpdateAccount(
    id: string,
    data: EditAccountInput,
  ): Promise<void> {
    await updateReconciliationAccount(uid, id, data);
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deletingAccount) return;
    setDeleteError(undefined);
    setIsDeleting(true);
    try {
      await deleteReconciliationAccount(uid, deletingAccount.id);
      setDeletingAccount(undefined);
    } catch {
      setDeleteError(DELETE_ACCOUNT_DIALOG_COPY.deleteError);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <AccountsView
        accounts={accountsQuery.reconciliationAccounts}
        balances={
          balances ?? (balancesError === undefined ? undefined : "unavailable")
        }
        currentMonth={currentReconciliationMonth()}
        hasError={accountsQuery.error !== undefined}
        isLoading={accountsQuery.isLoading}
        onAddAccount={() => {
          setAccountDialogOpen(true);
        }}
        onDeleteAccount={setDeletingAccount}
        onEditAccount={setEditingAccount}
      />
      <CreditCardSection uid={uid} />
      <CreateAccountDialog
        open={accountDialogOpen}
        onOpenChange={(open) => {
          setAccountDialogOpen(open);
          // It closes after an add too, so the next account gets a new key.
          if (!open) newAccountKey.renew();
        }}
        onSubmit={handleCreateAccount}
      />

      <EditAccountDialog
        key={editingAccount?.id ?? "none"}
        open={editingAccount !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditingAccount(undefined);
        }}
        account={editingAccount}
        onSubmit={handleUpdateAccount}
      />

      <DeleteAccountDialog
        open={deletingAccount !== undefined}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeletingAccount(undefined);
            setDeleteError(undefined);
          }
        }}
        accountName={deletingAccount?.name ?? ""}
        onConfirm={() => void handleConfirmDelete()}
        isDeleting={isDeleting}
        deleteError={deleteError}
      />
    </>
  );
}
