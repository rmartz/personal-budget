"use client";

import { useMemo, useState } from "react";

import type {
  CardBalances,
  Reconciliation,
} from "@/lib/firebase/schema/reconciliations";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import {
  entriesMatchSaved,
  hasEntries,
  type ReconciliationEntryValues,
} from "@/lib/reconciliation/save-reconciliation";

export interface ReconciliationEntriesOptions {
  /** A save of the month is running. */
  isSaving: boolean;
  /** What this page last saved for the month, if anything. */
  lastSaved: Reconciliation | undefined;
  month: string;
  /** The month's saved reconciliation, `null` if it was never saved. */
  savedQuery: { data: Reconciliation | null | undefined; isFetching: boolean };
  uid: string;
}

function matchesSaved(
  entries: ReconciliationEntryValues,
  saved: Reconciliation | undefined,
): boolean {
  return saved === undefined
    ? !hasEntries(entries)
    : entriesMatchSaved(entries, saved);
}

function isSameSave(
  a: Reconciliation | undefined,
  b: Reconciliation | undefined,
): boolean {
  return a?.savedAt.getTime() === b?.savedAt.getTime();
}

/**
 * The values entered for a month on /reconcile, starting from its saved ones.
 */
export function useReconciliationEntries({
  isSaving,
  lastSaved,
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
  const saved = savedQuery.data ?? undefined;

  const loadSaved = () => {
    setStartedFrom(saved);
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

  // The month can be saved again after it was loaded here. If that was this
  // page, or it was with the same values, carry on from the new copy. If it was
  // elsewhere, show its values, unless that would drop an edit: then ask. Wait
  // out a save, since its copy can arrive before its result does.
  const hasNewerCopy =
    isLoaded &&
    !isSaving &&
    savedQuery.data !== undefined &&
    !isSameSave(saved, startedFrom);
  const isOwnSave = lastSaved !== undefined && isSameSave(saved, lastSaved);
  const canContinue = isOwnSave || matchesSaved(entries, saved);
  const isUnedited = matchesSaved(entries, startedFrom);
  if (hasNewerCopy && canContinue) {
    setStartedFrom(saved);
  } else if (hasNewerCopy && isUnedited) {
    loadSaved();
  }

  return {
    /** Undefined while blank; `entries` counts that as zero. */
    alreadyInvested,
    entries,
    isLoaded,
    /** Keeps the edits, to be saved over the copy saved elsewhere. */
    keepEntries: () => {
      setStartedFrom(saved);
    },
    /** Shows the saved values, dropping any edits. */
    loadSaved,
    /** Loads the month again, dropping any edits. */
    reload: () => {
      setLoadedKey(undefined);
    },
    setAccountBalances,
    setAlreadyInvested,
    setCardBalances,
    setExpenseAmounts,
    /** The month was saved elsewhere after something was edited here. */
    savedElsewhere: hasNewerCopy && !canContinue && !isUnedited,
    setHoldingBalances,
    /** When the copy these values started from was saved, if there was one. */
    startedFromSavedAt: startedFrom?.savedAt,
  };
}
