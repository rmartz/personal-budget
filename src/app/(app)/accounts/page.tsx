"use client";

import { useState } from "react";

import { AccountsView } from "@/components/accounts/AccountsView";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { CreateAccountDialog } from "@/components/accounts/CreateAccountDialog";
import { DeleteAccountDialog } from "@/components/accounts/DeleteAccountDialog";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog.copy";
import type { EditAccountInput } from "@/components/accounts/EditAccountDialog";
import { EditAccountDialog } from "@/components/accounts/EditAccountDialog";
import { CreditCardSection } from "@/components/credit-cards/CreditCardSection";
import { UpdateBalanceDialog } from "@/components/month-balances/UpdateBalanceDialog";
import { useAccountBalances } from "@/hooks/use-account-balances";
import { useAuth } from "@/hooks/use-auth";
import { useCreateAccount } from "@/hooks/use-create-account";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { useUpdateMonthBalance } from "@/hooks/use-update-month-balance";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  currentReconciliationMonth,
  formatReconciliationMonth,
} from "@/lib/reconciliation/reconciliation-month";
import {
  deleteReconciliationAccount,
  updateReconciliationAccount,
} from "@/services/reconciliation-accounts";

export default function AccountsPage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const accountsQuery = useReconciliationAccounts(uid);
  const { balances, error: balancesError } = useAccountBalances(uid);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [addingCreditCard, setAddingCreditCard] = useState(false);
  const createAccount = useCreateAccount(uid);
  const [editingAccount, setEditingAccount] = useState<
    ReconciliationAccount | undefined
  >(undefined);
  const [deletingAccount, setDeletingAccount] = useState<
    ReconciliationAccount | undefined
  >(undefined);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
  const [isDeleting, setIsDeleting] = useState(false);
  const month = currentReconciliationMonth();
  // This month's stored balances, kept current as Reconcile writes them.
  const stored = useStoredReconciliation(uid, month);
  const updateMonthBalance = useUpdateMonthBalance(uid);
  const [updatingBalance, setUpdatingBalance] = useState<
    ReconciliationAccount | undefined
  >(undefined);

  if (authLoading || !user) {
    return null;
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
        currentMonth={month}
        hasError={accountsQuery.error !== undefined}
        isLoading={accountsQuery.isLoading}
        onAddAccount={() => {
          setAccountDialogOpen(true);
        }}
        onAddCreditCard={() => {
          setAddingCreditCard(true);
        }}
        onDeleteAccount={setDeletingAccount}
        onEditAccount={setEditingAccount}
        onUpdateBalance={setUpdatingBalance}
      />
      <CreditCardSection
        uid={uid}
        isAdding={addingCreditCard}
        onAddingChange={setAddingCreditCard}
      />
      <CreateAccountDialog
        open={accountDialogOpen}
        onOpenChange={(open) => {
          setAccountDialogOpen(open);
          if (!open) createAccount.close();
        }}
        onSubmit={createAccount.create}
        mustRetry={createAccount.mustRetry}
      />

      {/* Opened once the month is read, so it starts from the stored value. */}
      {updatingBalance !== undefined && !stored.isLoading && (
        <UpdateBalanceDialog
          fields={[
            {
              amount: stored.data?.accountBalances[updatingBalance.id],
              id: "balance",
              label: ACCOUNTS_PAGE_COPY.balanceFieldLabel,
            },
          ]}
          month={formatReconciliationMonth(month)}
          name={updatingBalance.name}
          onClose={() => {
            setUpdatingBalance(undefined);
          }}
          onSubmit={({ balance }) =>
            updateMonthBalance(month, {
              accountBalances: { [updatingBalance.id]: balance ?? null },
            })
          }
        />
      )}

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
