"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import type { SaveReconciliationInput } from "@/lib/reconciliation/save-reconciliation";
import { wasSaveStored } from "@/lib/reconciliation/saved-month-status";
import {
  getReconciliation,
  saveReconciliation,
} from "@/services/reconciliations";

import { savedReconciliationQueryKey } from "./use-saved-reconciliation";

export interface SaveReconciliationVariables {
  input: SaveReconciliationInput;
  /** When the copy being replaced was saved; absent if there was none. */
  replacesSavedAt: Date | undefined;
}

/** The month's saved copy, or `undefined` if it can't be loaded. */
async function loadCurrentCopy(
  month: string,
): Promise<{ saved: Reconciliation | undefined } | undefined> {
  try {
    return { saved: await getReconciliation(month) };
  } catch {
    return undefined;
  }
}

/** Saves the month's reconciliation and caches it as the month's saved one. */
export function useSaveReconciliation(uid: string, month: string) {
  const queryClient = useQueryClient();
  const queryKey = savedReconciliationQueryKey(uid, month);

  return useMutation({
    mutationFn: async ({
      input,
      replacesSavedAt,
    }: SaveReconciliationVariables) => {
      if (!uid) {
        throw new Error(
          "Cannot save reconciliation: user is not authenticated",
        );
      }
      try {
        return await saveReconciliation(month, input, replacesSavedAt);
      } catch (error) {
        // The save can be stored although its response was lost, and trying
        // again is then refused as out of date. So check before calling it
        // failed: a stored one then updates the other pages like any save.
        const current = await loadCurrentCopy(month);
        if (
          current?.saved !== undefined &&
          wasSaveStored(current.saved, { input, replacesSavedAt })
        ) {
          return current.saved;
        }
        if (current !== undefined) {
          // As in `onSuccess`, an older fetch must not overwrite this copy.
          await queryClient.cancelQueries({ queryKey });
          queryClient.setQueryData(queryKey, current.saved ?? null);
        }
        throw error;
      }
    },
    // A fetch of the month already in flight could land after the save and
    // replace it in the cache with the record from before the save.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: async (saved) => {
      // A fetch that started during the save may hold the record from before it,
      // and would overwrite the saved one in the cache.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(
        savedReconciliationQueryKey(uid, saved.month),
        saved,
      );
      // The Investments page shows the saved month. Clear its figures rather
      // than mark them stale, so it can't show the ones from before the save,
      // and load them again if the page is already open.
      void queryClient.resetQueries({ queryKey: ["investments-summary", uid] });
    },
  });
}
