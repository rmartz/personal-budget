"use client";

import { useState } from "react";

import { AccountsView } from "@/components/accounts/AccountsView";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { CreateAccountDialog } from "@/components/accounts/CreateAccountDialog";
import { DeleteAccountDialog } from "@/components/accounts/DeleteAccountDialog";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/DeleteAccountDialog.copy";
import type { EditAccountInput } from "@/components/accounts/EditAccountDialog";
import { EditAccountDialog } from "@/components/accounts/EditAccountDialog";
import { CREDIT_CARD_LIST_COPY } from "@/components/credit-cards/CreditCardList";
import { CreditCardSection } from "@/components/credit-cards/CreditCardSection";
import { MonthBalanceDialog } from "@/components/month-balance/MonthBalanceDialog";
import { useAccountBalances } from "@/hooks/use-account-balances";
import { useAuth } from "@/hooks/use-auth";
import { useCreateAccount } from "@/hooks/use-create-account";
import { useMonthBalances } from "@/hooks/use-month-balances";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { cardBalancesPatch } from "@/lib/reconciliation/reconciliation-patch";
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
  const [balanceCard, setBalanceCard] = useState<CreditCard | undefined>(
    undefined,
  );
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
        canUpdateBalance={monthBalances.canUpdate}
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
        recordedAccountIds={
          new Set(
            Object.keys(monthBalances.reconciliation?.accountBalances ?? {}),
          )
        }
      />
      <CreditCardSection
        canUpdateBalance={monthBalances.canUpdate}
        onUpdateBalance={setBalanceCard}
        recordedCardIds={
          new Set(Object.keys(monthBalances.reconciliation?.cardBalances ?? {}))
        }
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
          loadFailed={monthBalances.loadFailed}
          month={monthBalances.month}
          onClose={() => {
            setBalanceAccount(undefined);
          }}
          onSubmit={(changes, month) =>
            monthBalances.save(month, {
              accountBalances: Object.fromEntries(
                Object.values(changes).map((amount) => [
                  balanceAccount.id,
                  amount,
                ]),
              ),
            })
          }
          title={ACCOUNTS_PAGE_COPY.balanceDialogTitle({
            isRecorded:
              monthBalances.reconciliation?.accountBalances[
                balanceAccount.id
              ] !== undefined,
            name: balanceAccount.name,
          })}
        />
      )}

      {balanceCard !== undefined && (
        <MonthBalanceDialog
          fields={[
            {
              amount:
                monthBalances.reconciliation?.cardBalances[balanceCard.id]
                  ?.statementBalance,
              key: "statementBalance",
              label: CREDIT_CARD_LIST_COPY.statementBalanceLabel,
              optional: true,
            },
            {
              amount:
                monthBalances.reconciliation?.cardBalances[balanceCard.id]
                  ?.totalBalance,
              fallbackKey: "statementBalance",
              hint: CREDIT_CARD_LIST_COPY.totalBalanceHint,
              key: "totalBalance",
              label: CREDIT_CARD_LIST_COPY.totalBalanceLabel,
            },
          ]}
          loadFailed={monthBalances.loadFailed}
          month={monthBalances.month}
          onClose={() => {
            setBalanceCard(undefined);
          }}
          onSubmit={(changes, month) =>
            monthBalances.save(
              month,
              cardBalancesPatch(balanceCard.id, changes),
            )
          }
          title={CREDIT_CARD_LIST_COPY.balanceDialogTitle({
            isRecorded:
              monthBalances.reconciliation?.cardBalances[balanceCard.id] !==
              undefined,
            name: balanceCard.name,
          })}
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
