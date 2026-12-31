"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateLedgers } from "@/hooks/use-ledgers";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { saveInOrder, transactionSaveKey } from "@/lib/save-order";
import { updateTransactionAndGoalPurchase } from "@/services/goal-purchase";

type UpdateTransactionInput = Pick<
  BudgetLedgerTransaction,
  "date" | "amount" | "description" | "notes"
>;

interface UpdateTransactionArgs {
  id: string;
  data: UpdateTransactionInput;
}

export function useUpdateTransaction(uid: string, ledgerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: UpdateTransactionArgs) => {
      if (!uid || !ledgerId) {
        throw new Error("Cannot update transaction: missing uid or ledgerId");
      }
      // A goal purchase linked to this expense follows its amount and date.
      // An amount for it entered on Reconcile may still be saving (#1337).
      await saveInOrder(transactionSaveKey(uid, ledgerId, id), () =>
        updateTransactionAndGoalPurchase(uid, ledgerId, id, data),
      );
    },
    // Settled, not success: when a linked goal purchase fails to follow, the
    // transaction itself has still changed.
    onSettled: () => {
      void invalidateLedgers(queryClient, uid);
    },
  });
}
