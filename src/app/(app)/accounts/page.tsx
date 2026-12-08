"use client";

import { useState } from "react";

import { AccountsView } from "@/components/accounts/AccountsView";
import type { CreateAccountInput } from "@/components/accounts/CreateAccountDialog";
import { CreateAccountDialog } from "@/components/accounts/CreateAccountDialog";
import { useAuth } from "@/hooks/use-auth";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useReconciliationExpenses } from "@/hooks/use-reconciliation-expenses";
import { createReconciliationAccount } from "@/services/reconciliation-accounts";

// No month's expense amounts are persisted yet, so every expense counts as
// missing this month. #648 passes the saved month's amounts here instead.
const NO_EXPENSE_AMOUNTS: Record<string, number | undefined> = {};

export default function AccountsPage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const accountsQuery = useReconciliationAccounts(uid);
  const expensesQuery = useReconciliationExpenses(uid);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);

  if (authLoading || !user) {
    return null;
  }

  async function handleCreateAccount(input: CreateAccountInput) {
    await createReconciliationAccount(uid, {
      name: input.name,
      targetFloat: input.targetFloat,
      tier: input.type,
    });
  }

  return (
    <>
      <AccountsView
        accounts={accountsQuery.reconciliationAccounts}
        expenseAmounts={NO_EXPENSE_AMOUNTS}
        expenses={expensesQuery.reconciliationExpenses}
        hasError={
          accountsQuery.error !== undefined || expensesQuery.error !== undefined
        }
        isLoading={accountsQuery.isLoading || expensesQuery.isLoading}
        onAddAccount={() => {
          setAccountDialogOpen(true);
        }}
      />
      <CreateAccountDialog
        open={accountDialogOpen}
        onOpenChange={setAccountDialogOpen}
        onSubmit={handleCreateAccount}
      />
    </>
  );
}
