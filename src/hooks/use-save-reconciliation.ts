"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { SaveReconciliationInput } from "@/lib/reconciliation/save-reconciliation";
import { saveReconciliation } from "@/services/reconciliations";

import { savedReconciliationQueryKey } from "./use-saved-reconciliation";

/** Saves the month's reconciliation and caches it as the month's saved one. */
export function useSaveReconciliation(uid: string, month: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveReconciliationInput) => {
      if (!uid) {
        return Promise.reject(
          new Error("Cannot save reconciliation: user is not authenticated"),
        );
      }
      return saveReconciliation(month, input);
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(
        savedReconciliationQueryKey(uid, saved.month),
        saved,
      );
    },
  });
}
