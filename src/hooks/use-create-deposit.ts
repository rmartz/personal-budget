"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateLedgers } from "@/hooks/use-ledgers";
import type { NewBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { createDeposit } from "@/services/transactions";

type DepositInput = Omit<NewBudgetLedgerTransaction, "type">;

export function useCreateDeposit(uid: string, ledgerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: DepositInput) => {
      if (!uid || !ledgerId) {
        return Promise.reject(
          new Error("Cannot create transaction: missing uid or ledgerId"),
        );
      }
      return createDeposit(uid, ledgerId, data);
    },
    onSuccess: () => {
      void invalidateLedgers(queryClient, uid);
    },
  });
}
