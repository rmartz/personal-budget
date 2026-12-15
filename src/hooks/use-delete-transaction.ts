"use client";

import { useMutation } from "@tanstack/react-query";

import { syncGoalPurchaseWithTransaction } from "@/services/goal-purchase";
import { deleteTransaction } from "@/services/transactions";

export function useDeleteTransaction(uid: string, ledgerId: string) {
  return useMutation({
    mutationFn: async (transactionId: string) => {
      if (!uid || !ledgerId) {
        throw new Error(
          "Cannot delete transaction: user is not authenticated or ledger id is missing",
        );
      }
      await deleteTransaction(uid, ledgerId, transactionId);
      // A goal purchase linked to this expense goes with it.
      await syncGoalPurchaseWithTransaction(
        uid,
        ledgerId,
        transactionId,
        undefined,
      );
    },
  });
}
