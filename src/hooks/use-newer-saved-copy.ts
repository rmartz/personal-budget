"use client";

import { useState } from "react";

import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/save-reconciliation";
import { enteredValuesMatch } from "@/lib/reconciliation/saved-month-status";

export interface NewerSavedCopyOptions {
  continueFromSaved: () => void;
  entries: ReconciliationEntryValues;
  expenses: ReconciliationExpense[];
  /** The month's entries are loaded and no save of it is running. */
  isReady: boolean;
  /** What this page last saved for the month, if anything. */
  lastSaved: Reconciliation | undefined;
  loadSaved: () => void;
  /** Identifies the user and month. */
  monthKey: string;
  saved: Reconciliation | undefined;
  /** The saved copy the entries were last loaded from or saved as. */
  startedFrom: Reconciliation | undefined;
  /** `saved` is a save by this page that seemed to fail. */
  wasSaveStored: boolean;
}

function isSameSave(
  a: Reconciliation | undefined,
  b: Reconciliation | undefined,
): boolean {
  return a?.savedAt.getTime() === b?.savedAt.getTime();
}

/**
 * Handles a month being saved again after /reconcile loaded it. After this
 * page's own save, the entries carry on from the new copy. A copy saved
 * elsewhere replaces them, unless that would drop an edit. Then this returns
 * `true`, until the user chooses which values to keep.
 */
export function useNewerSavedCopy({
  continueFromSaved,
  entries,
  expenses,
  isReady,
  lastSaved,
  loadSaved,
  monthKey,
  saved,
  startedFrom,
  wasSaveStored,
}: NewerSavedCopyOptions): boolean {
  // What the user was last asked about. Once asked, only their choice settles
  // it: a half-typed number can match either copy by chance.
  const [askedKey, setAskedKey] = useState<string>();
  const key = `${monthKey}:${startedFrom?.savedAt.toISOString() ?? ""}`;
  const hasNewerCopy = isReady && !isSameSave(saved, startedFrom);

  if (hasNewerCopy && askedKey !== key) {
    if (lastSaved !== undefined && isSameSave(saved, lastSaved)) {
      continueFromSaved();
    } else if (enteredValuesMatch(entries, saved, expenses)) {
      loadSaved();
    } else if (wasSaveStored) {
      continueFromSaved();
    } else if (enteredValuesMatch(entries, startedFrom, expenses)) {
      loadSaved();
    } else {
      setAskedKey(key);
    }
  }

  return hasNewerCopy && askedKey === key;
}
