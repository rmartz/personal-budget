"use client";

import { useState } from "react";

import { CreateExpenseDialog } from "@/components/reconcile/CreateExpenseDialog";
import { editedValues } from "@/components/reconcile/edited-values";
import { EditExpenseDialog } from "@/components/reconcile/EditExpenseDialog";
import { ReconcileView } from "@/components/reconcile/ReconcileView";
import { useAuth } from "@/hooks/use-auth";
import { useNewerSavedCopy } from "@/hooks/use-newer-saved-copy";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { useReconciliationEntries } from "@/hooks/use-reconciliation-entries";
import { useSaveReconciliation } from "@/hooks/use-save-reconciliation";
import { useSavedReconciliation } from "@/hooks/use-saved-reconciliation";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { withFixedAmounts } from "@/lib/reconciliation/fixed-expenses";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { toSaveReconciliationInput } from "@/lib/reconciliation/save-reconciliation";
import {
  savedMonthStatus,
  wasSaveStored,
} from "@/lib/reconciliation/saved-month-status";
import {
  createReconciliationExpense,
  updateReconciliationExpense,
} from "@/services/reconciliation-expenses";
import { ReconciliationConflictError } from "@/services/reconciliations";

export default function ReconcilePage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ReconciliationExpense>();
  const [month, setMonth] = useState(currentReconciliationMonth);
  const savedQuery = useSavedReconciliation(uid, month);
  const saveMutation = useSaveReconciliation(uid, month);
  const saved = savedQuery.data ?? undefined;

  const {
    alreadyInvested,
    continueFromSaved,
    entries,
    isLoaded,
    keepEdits,
    loadSaved,
    reload,
    setAccountBalances,
    setAlreadyInvested,
    setCardBalances,
    setExpenseAmounts,
    setHoldingBalances,
    startedFrom,
  } = useReconciliationEntries({ month, savedQuery, uid });
  const reconciliation = useReconciliation(uid, month, entries);
  const { expenses } = reconciliation;
  const { result } = reconciliation.outcome;
  // A save whose response was lost isn't a failure once its copy turns up.
  const saveWasStored =
    saveMutation.isError && wasSaveStored(saved, saveMutation.variables);
  const saveFailed = saveMutation.isError && !saveWasStored;
  const saveConflicted =
    saveFailed && saveMutation.error instanceof ReconciliationConflictError;
  const savedElsewhere = useNewerSavedCopy({
    continueFromSaved,
    entries,
    expenses,
    isReady:
      isLoaded && savedQuery.data !== undefined && !saveMutation.isPending,
    lastSaved: saveMutation.data,
    loadSaved,
    monthKey: `${uid}:${month}`,
    saved,
    startedFrom,
    wasSaveStored: saveWasStored,
  });
  const refreshFailed =
    reconciliation.cardsRefreshFailed || savedQuery.isRefetchError;
  const status = savedMonthStatus({
    currentMonth: currentReconciliationMonth(),
    entries,
    expenses,
    figuresAreCurrent:
      !refreshFailed &&
      !reconciliation.isRefreshing &&
      savedQuery.fetchStatus === "idle",
    month,
    result,
    saved,
  });
  const { savedResult } = status;

  const handleSave = () => {
    const fixedAmounts = withFixedAmounts(
      {},
      expenses,
      entries.keptExpenseAmounts,
    );
    saveMutation.mutate(
      {
        input: toSaveReconciliationInput(
          {
            ...entries,
            expenseAmounts: { ...entries.expenseAmounts, ...fixedAmounts },
          },
          result,
        ),
        replacesSavedAt: startedFrom?.savedAt,
      },
      {
        // Keep what was saved, in case an expense is later deleted or made
        // varying: its amount would then be compared with the saved one. Leave
        // any amount entered during the save.
        onSuccess: () => {
          setExpenseAmounts((prev) => ({
            ...prev,
            ...Object.fromEntries(
              Object.entries(fixedAmounts).filter(
                ([id]) => prev[id] === entries.expenseAmounts[id],
              ),
            ),
          }));
        },
      },
    );
  };

  if (authLoading || !user) return null;

  return (
    <>
      <ReconcileView
        accountBalances={entries.accountBalances}
        accounts={reconciliation.accounts}
        alreadyInvested={alreadyInvested}
        cardBalances={entries.cardBalances}
        cards={reconciliation.cards}
        expenseAmounts={status.expenseAmounts}
        expenses={expenses}
        hasError={
          reconciliation.error !== undefined || savedQuery.isLoadingError
        }
        hasNoLedgers={reconciliation.hasNoLedgers}
        holdingBalances={entries.holdingBalances}
        holdings={reconciliation.holdings}
        isLoading={reconciliation.isLoading || !isLoaded}
        month={month}
        onAccountBalanceChange={(accountId, balance) => {
          setAccountBalances((prev) => ({ ...prev, [accountId]: balance }));
        }}
        onAlreadyInvestedChange={setAlreadyInvested}
        onCardBalancesChange={(cardId, balances) => {
          setCardBalances((prev) => ({ ...prev, [cardId]: balances }));
        }}
        onEditExpense={setEditingExpense}
        onExpenseAmountChange={(expenseId, amount) => {
          setExpenseAmounts((prev) => ({ ...prev, [expenseId]: amount }));
        }}
        onHoldingBalanceChange={(holdingId, balance) => {
          setHoldingBalances((prev) => ({ ...prev, [holdingId]: balance }));
        }}
        onMonthChange={(nextMonth) => {
          setMonth(nextMonth);
          reload();
          saveMutation.reset();
        }}
        onNewExpense={() => {
          setExpenseDialogOpen(true);
        }}
        outcome={
          savedResult === undefined
            ? reconciliation.outcome
            : { ...reconciliation.outcome, result: savedResult }
        }
        posture={reconciliation.posture}
        refreshFailed={refreshFailed}
        saveBar={{
          canUpdateResult: status.canUpdateResult,
          hasUnsavedChanges: status.hasUnsavedChanges,
          isComplete: (savedResult ?? result) !== undefined,
          isSaving: saveMutation.isPending,
          resultNowAvailable: status.resultNowAvailable,
          onSave: handleSave,
          saveConflicted,
          saveFailed: saveFailed && !saveConflicted,
          savedAt: saved?.savedAt,
          savedElsewhere: savedElsewhere
            ? {
                changes: editedValues({
                  ...reconciliation,
                  entries,
                  saved,
                  startedFrom,
                }),
                onKeepEdits: () => {
                  keepEdits();
                  saveMutation.reset();
                },
                onUseSaved: () => {
                  loadSaved();
                  saveMutation.reset();
                },
              }
            : undefined,
        }}
        savedExpenseAmounts={saved?.expenseAmounts}
        savedResultDifference={status.savedResultDifference}
      />
      <CreateExpenseDialog
        cards={reconciliation.loadedCards}
        open={expenseDialogOpen}
        onOpenChange={setExpenseDialogOpen}
        onSubmit={async (data) => {
          await createReconciliationExpense(uid, data);
        }}
      />
      <EditExpenseDialog
        cards={reconciliation.loadedCards}
        expense={editingExpense}
        key={editingExpense?.id ?? "none"}
        onOpenChange={(open) => {
          if (!open) setEditingExpense(undefined);
        }}
        onSubmit={(id, data) => updateReconciliationExpense(uid, id, data)}
        open={editingExpense !== undefined}
      />
    </>
  );
}
