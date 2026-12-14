"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { SaveReconciliationInput } from "@/lib/reconciliation/save-reconciliation";
import {
  ReconciliationConflictError,
  saveReconciliation,
} from "@/services/reconciliations";

import { savedReconciliationQueryKey } from "./use-saved-reconciliation";

export interface SaveReconciliationVariables {
  input: SaveReconciliationInput;
  /** When the copy being replaced was saved; absent if there was none. */
  replacesSavedAt: Date | undefined;
}

/** Saves the month's reconciliation and caches it as the month's saved one. */
export function useSaveReconciliation(uid: string, month: string) {
  const queryClient = useQueryClient();
  const queryKey = savedReconciliationQueryKey(uid, month);

  return useMutation({
    mutationFn: ({ input, replacesSavedAt }: SaveReconciliationVariables) => {
      if (!uid) {
        return Promise.reject(
          new Error("Cannot save reconciliation: user is not authenticated"),
        );
      }
      return saveReconciliation(month, input, replacesSavedAt);
    },
    // A fetch of the month already in flight could land after the save and
    // replace it in the cache with the record from before the save.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onError: async (error) => {
      // Load the newer copy before the save counts as finished, so it can't be
      // tried again from the older one.
      if (error instanceof ReconciliationConflictError) {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
    onSuccess: async (saved) => {
      // A fetch that started during the save could replace it in the same way.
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
