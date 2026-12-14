"use client";

import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";

export interface NewerSavedCopyOptions {
  continueFromSaved: () => void;
  /** A value was edited and differs from the one in `saved`. */
  hasEdits: boolean;
  /** `saved` is one this page saved, even if that seemed to fail. */
  isOwnSave: boolean;
  /** The month's entries are loaded and no save of it is running. */
  isReady: boolean;
  /** What this page last saved for the month, if anything. */
  lastSaved: Reconciliation | undefined;
  loadSaved: () => void;
  saved: Reconciliation | undefined;
  /** The saved copy the entries were last loaded from or saved as. */
  startedFrom: Reconciliation | undefined;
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
 * `true`: the page has to ask which values to keep, and hold them until then.
 */
export function useNewerSavedCopy({
  continueFromSaved,
  hasEdits,
  isOwnSave,
  isReady,
  lastSaved,
  loadSaved,
  saved,
  startedFrom,
}: NewerSavedCopyOptions): boolean {
  if (!isReady || isSameSave(saved, startedFrom)) return false;
  if (isOwnSave || (lastSaved !== undefined && isSameSave(saved, lastSaved))) {
    continueFromSaved();
    return false;
  }
  if (!hasEdits) loadSaved();
  return hasEdits;
}
