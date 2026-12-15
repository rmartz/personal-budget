"use client";

import { useMutation } from "@tanstack/react-query";

import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { syncGoalPurchaseWithTransaction } from "@/services/goal-purchase";
import { updateTransaction } from "@/services/transactions";

type UpdateTransactionInput = Pick<
  BudgetLedgerTransaction,
  "date" | "amount" | "description"
>;

interface UpdateTransactionArgs {
  id: string;
  data: UpdateTransactionInput;
}

export function useUpdateTransaction(uid: string, ledgerId: string) {
  return useMutation({
    mutationFn: async ({ id, data }: UpdateTransactionArgs) => {
      if (!uid || !ledgerId) {
        throw new Error("Cannot update transaction: missing uid or ledgerId");
      }
      await updateTransaction(uid, ledgerId, id, data);
      // A goal purchase linked to this expense follows its amount and date.
      await syncGoalPurchaseWithTransaction(uid, ledgerId, id, {
        amount: data.amount,
        date: data.date,
      });
    },
  });
}
