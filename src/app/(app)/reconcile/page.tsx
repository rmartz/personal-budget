"use client";

import { useMemo, useState } from "react";

import type { CreateExpenseInput } from "@/components/reconcile/CreateExpenseDialog";
import { CreateExpenseDialog } from "@/components/reconcile/CreateExpenseDialog";
import { EditExpenseDialog } from "@/components/reconcile/EditExpenseDialog";
import { ReconcileView } from "@/components/reconcile/ReconcileView";
import { useAuth } from "@/hooks/use-auth";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { useSaveReconciliation } from "@/hooks/use-save-reconciliation";
import { useSavedReconciliation } from "@/hooks/use-saved-reconciliation";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import {
  withFixedAmounts,
  withoutFixedAmounts,
} from "@/lib/reconciliation/fixed-expenses";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import {
  entriesMatchSaved,
  hasEntries,
  sameResult,
  toSaveReconciliationInput,
} from "@/lib/reconciliation/save-reconciliation";
import {
  createReconciliationExpense,
  updateReconciliationExpense,
} from "@/services/reconciliation-expenses";

export default function ReconcilePage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ReconciliationExpense>();
  const [month, setMonth] = useState(currentReconciliationMonth);
  const [accountBalances, setAccountBalances] = useState<
    Record<string, number | undefined>
  >({});
  const [cardBalances, setCardBalances] = useState<
    Record<string, CardBalances | undefined>
  >({});
  const [expenseAmounts, setExpenseAmounts] = useState<
    Record<string, number | undefined>
  >({});
  const [holdingBalances, setHoldingBalances] = useState<
    Record<string, number | undefined>
  >({});
  const [alreadyInvested, setAlreadyInvested] = useState<number | undefined>(
    undefined,
  );
  // The `uid:month` whose saved entries have been loaded into the inputs.
  const [loadedKey, setLoadedKey] = useState<string>();

  const savedQuery = useSavedReconciliation(uid, month);
  const saveMutation = useSaveReconciliation(uid, month);
  const saved = savedQuery.data ?? undefined;

  // Load a month's saved entries (blank if never saved) once each time the
  // month is opened, from fresh data only: a cached copy may be out of date,
  // so wait out its refetch. Edits then take over. The inputs are hidden until
  // then, so nothing typed can be overwritten.
  const monthKey = `${uid}:${month}`;
  const isLoaded = loadedKey === monthKey;
  if (savedQuery.data !== undefined && !savedQuery.isFetching && !isLoaded) {
    setLoadedKey(monthKey);
    setAccountBalances(saved?.accountBalances ?? {});
    setCardBalances(saved?.cardBalances ?? {});
    setExpenseAmounts(saved?.expenseAmounts ?? {});
    setHoldingBalances(saved?.holdingBalances ?? {});
    setAlreadyInvested(saved?.alreadyInvestedThisMonth);
  }

  const entries = useMemo(
    () => ({
      accountBalances,
      alreadyInvestedThisMonth: alreadyInvested ?? 0,
      cardBalances,
      expenseAmounts,
      holdingBalances,
    }),
    [
      accountBalances,
      alreadyInvested,
      cardBalances,
      expenseAmounts,
      holdingBalances,
    ],
  );
  const reconciliation = useReconciliation(uid, month, entries);
  const { expenses } = reconciliation;
  const { result } = reconciliation.outcome;
  // A fixed expense's amount isn't entered here, so it is never an edit.
  const enteredValues = {
    ...entries,
    expenseAmounts: withoutFixedAmounts(expenseAmounts, expenses),
  };
  // A saved month is a record of that month: while its entries are unchanged,
  // show the result it was saved with, even if today's setup would give a
  // different one.
  const entriesUnchanged =
    saved !== undefined &&
    entriesMatchSaved(enteredValues, {
      ...saved,
      expenseAmounts: withoutFixedAmounts(saved.expenseAmounts, expenses),
    });
  const savedResult = entriesUnchanged ? saved.result : undefined;
  // Fixed expenses show the amounts the month was saved with, unless the result
  // shown was worked out from today's.
  const showsSavedAmounts =
    entriesUnchanged && (savedResult !== undefined || result === undefined);
  // The current month can still be updated to today's setup. Past months stay
  // as saved unless an entry is edited.
  const savedResultDifference =
    savedResult === undefined || sameResult(result, savedResult)
      ? undefined
      : month !== currentReconciliationMonth()
        ? "differs"
        : result === undefined
          ? "needsValues"
          : "canUpdate";
  // With no entry edited, only offer to save once everything shown is current.
  // Otherwise a click could replace newer values, saved elsewhere, with these.
  const refreshFailed =
    reconciliation.cardsRefreshFailed || savedQuery.isRefetchError;
  const figuresAreCurrent =
    !refreshFailed &&
    !reconciliation.isRefreshing &&
    savedQuery.fetchStatus === "idle";
  const canUpdateResult =
    savedResultDifference === "canUpdate" && figuresAreCurrent;
  // A month saved without a result has no figure to protect: once one can be
  // computed, offer to store it.
  const resultNowAvailable =
    entriesUnchanged &&
    saved.result === undefined &&
    result !== undefined &&
    figuresAreCurrent;

  const handleCreateExpense = async (data: CreateExpenseInput) => {
    if (authLoading || !user) throw new Error("User is not authenticated");
    await createReconciliationExpense(user.uid, data);
  };

  const handleSave = () => {
    const amounts = withFixedAmounts(expenseAmounts, expenses);
    // Keep what is saved, in case an expense is later deleted or made varying.
    setExpenseAmounts(amounts);
    saveMutation.mutate(
      toSaveReconciliationInput(
        { ...entries, expenseAmounts: amounts },
        result,
      ),
    );
  };

  if (authLoading || !user) return null;

  return (
    <>
      <ReconcileView
        accountBalances={accountBalances}
        accounts={reconciliation.accounts}
        alreadyInvested={alreadyInvested}
        cardBalances={cardBalances}
        cards={reconciliation.cards}
        expenseAmounts={expenseAmounts}
        expenses={expenses}
        hasError={
          reconciliation.error !== undefined || savedQuery.isLoadingError
        }
        hasNoLedgers={reconciliation.hasNoLedgers}
        holdingBalances={holdingBalances}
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
          setLoadedKey(undefined);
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
          canUpdateResult,
          hasUnsavedChanges:
            saved === undefined ? hasEntries(enteredValues) : !entriesUnchanged,
          isComplete: (savedResult ?? result) !== undefined,
          isSaving: saveMutation.isPending,
          resultNowAvailable,
          onSave: handleSave,
          saveFailed: saveMutation.isError,
          savedAt: saved?.savedAt,
        }}
        savedExpenseAmounts={saved?.expenseAmounts}
        savedResultDifference={savedResultDifference}
        showsSavedAmounts={showsSavedAmounts}
      />
      <CreateExpenseDialog
        cards={reconciliation.loadedCards}
        open={expenseDialogOpen}
        onOpenChange={setExpenseDialogOpen}
        onSubmit={handleCreateExpense}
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
