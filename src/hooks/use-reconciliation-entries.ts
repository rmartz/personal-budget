"use client";

import { useMemo, useState } from "react";

import type {
  CardBalances,
  Reconciliation,
} from "@/lib/firebase/schema/reconciliations";
import {
  keepAmountEdits,
  keepGroupedAmountEdits,
} from "@/lib/reconciliation/keep-edits";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import type { SaveReconciliationInput } from "@/lib/reconciliation/save-reconciliation";
import { wasSaveStored } from "@/lib/reconciliation/saved-month-status";

export interface ReconciliationEntriesOptions {
  month: string;
  /** The month's saved reconciliation, `null` if it was never saved. */
  savedQuery: { data: Reconciliation | null | undefined; isFetching: boolean };
  uid: string;
}

/**
 * The values entered for a month on /reconcile, starting from its saved ones.
 */
export function useReconciliationEntries({
  month,
  savedQuery,
  uid,
}: ReconciliationEntriesOptions) {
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
  // The saved copy the inputs were last loaded from or saved as.
  const [startedFrom, setStartedFrom] = useState<Reconciliation>();
  // What this page has tried to save over that copy.
  const [attempts, setAttempts] = useState<SaveReconciliationInput[]>([]);
  const saved = savedQuery.data ?? undefined;

  const startFromSaved = () => {
    setStartedFrom(saved);
    setAttempts([]);
  };

  const loadSaved = () => {
    startFromSaved();
    setAccountBalances(saved?.accountBalances ?? {});
    setCardBalances(saved?.cardBalances ?? {});
    setExpenseAmounts(saved?.expenseAmounts ?? {});
    setHoldingBalances(saved?.holdingBalances ?? {});
    setAlreadyInvested(saved?.alreadyInvestedThisMonth);
  };

  // Load a month's saved entries (blank if never saved) once each time the
  // month is opened, from fresh data only: a cached copy may be out of date,
  // so wait out its refetch. Edits then take over. The inputs are hidden until
  // then, so nothing typed can be overwritten.
  const monthKey = `${uid}:${month}`;
  const isLoaded = loadedKey === monthKey;
  if (savedQuery.data !== undefined && !savedQuery.isFetching && !isLoaded) {
    setLoadedKey(monthKey);
    loadSaved();
  }

  // Saving a past month again keeps its fixed expenses as they were: a change
  // to an expense applies from now on.
  const isPastMonth = month < currentReconciliationMonth();
  const keptExpenseAmounts = isPastMonth ? saved?.expenseAmounts : undefined;

  const entries = useMemo(
    () => ({
      accountBalances,
      alreadyInvestedThisMonth: alreadyInvested ?? 0,
      cardBalances,
      expenseAmounts,
      holdingBalances,
      keptExpenseAmounts,
    }),
    [
      accountBalances,
      alreadyInvested,
      cardBalances,
      expenseAmounts,
      holdingBalances,
      keptExpenseAmounts,
    ],
  );

  /**
   * Takes the newer saved values, except where an entry was edited. A new kind
   * of entry also has to be added to `editedValues`, which lists the edits.
   */
  const keepEdits = () => {
    startFromSaved();
    setAccountBalances(
      keepAmountEdits(
        accountBalances,
        startedFrom?.accountBalances,
        saved?.accountBalances,
      ),
    );
    setCardBalances(
      keepGroupedAmountEdits(
        cardBalances,
        startedFrom?.cardBalances,
        saved?.cardBalances,
      ),
    );
    setExpenseAmounts(
      keepAmountEdits(
        expenseAmounts,
        startedFrom?.expenseAmounts,
        saved?.expenseAmounts,
      ),
    );
    setHoldingBalances(
      keepAmountEdits(
        holdingBalances,
        startedFrom?.holdingBalances,
        saved?.holdingBalances,
      ),
    );
    // An edited amount stays as it is, blank included.
    if (
      (alreadyInvested ?? 0) === (startedFrom?.alreadyInvestedThisMonth ?? 0)
    ) {
      setAlreadyInvested(saved?.alreadyInvestedThisMonth);
    }
  };

  return {
    /** Undefined while blank; `entries` counts that as zero. */
    alreadyInvested,
    /** Keeps every value as it is, as entered over the latest saved copy. */
    continueFromSaved: startFromSaved,
    entries,
    isLoaded,
    /** The saved copy is one this page saved, even if that seemed to fail. */
    isOwnSave:
      saved !== undefined &&
      attempts.some((input) =>
        wasSaveStored(saved, {
          input,
          replacesSavedAt: startedFrom?.savedAt,
        }),
      ),
    keepEdits,
    /** Shows the saved values, dropping any edits. */
    loadSaved,
    /** Notes what is about to be saved, for `isOwnSave`. */
    recordAttempt: (input: SaveReconciliationInput) => {
      setAttempts((prev) => [...prev, input]);
    },
    /** Loads the month again, dropping any edits. */
    reload: () => {
      setLoadedKey(undefined);
    },
    setAccountBalances,
    setAlreadyInvested,
    setCardBalances,
    setExpenseAmounts,
    setHoldingBalances,
    /** The saved copy these values started from, if there was one. */
    startedFrom,
  };
}
