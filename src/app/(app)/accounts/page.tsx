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
import { MonthBalanceDialog } from "@/components/month-balance/MonthBalanceDialog";
import { useAccountBalances } from "@/hooks/use-account-balances";
import { useAuth } from "@/hooks/use-auth";
import { useCreateAccount } from "@/hooks/use-create-account";
import { useMonthBalances } from "@/hooks/use-month-balances";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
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
  const monthBalances = useMonthBalances(uid);
  const [balanceAccount, setBalanceAccount] = useState<
    ReconciliationAccount | undefined
  >(undefined);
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
        canUpdateBalance={monthBalances.reconciliation !== undefined}
        balances={
          balances ?? (balancesError === undefined ? undefined : "unavailable")
        }
        currentMonth={currentReconciliationMonth()}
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
        onUpdateBalance={setBalanceAccount}
      />
      <CreditCardSection
        monthBalances={monthBalances}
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

      <EditAccountDialog
        key={editingAccount?.id ?? "none"}
        open={editingAccount !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditingAccount(undefined);
        }}
        account={editingAccount}
        onSubmit={handleUpdateAccount}
      />

      {balanceAccount !== undefined && (
        <MonthBalanceDialog
          fields={[
            {
              amount:
                monthBalances.reconciliation?.accountBalances[
                  balanceAccount.id
                ],
              key: "balance",
              label: ACCOUNTS_PAGE_COPY.balanceLabel,
            },
          ]}
          month={monthBalances.month}
          onClose={() => {
            setBalanceAccount(undefined);
          }}
          onSubmit={({ balance }) =>
            monthBalances.save({
              accountBalances: { [balanceAccount.id]: balance ?? null },
            })
          }
          title={ACCOUNTS_PAGE_COPY.updateBalanceTitle(balanceAccount.name)}
        />
      )}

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
