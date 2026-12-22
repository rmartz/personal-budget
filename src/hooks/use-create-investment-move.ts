"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateLedgers } from "@/hooks/use-ledgers";
import type { NewInvestmentMove } from "@/lib/ledgers/investment-move";
import { createInvestmentMove } from "@/services/investment-moves";

/** Saves a move between a ledger's cash and its investments (#1137). */
export function useCreateInvestmentMove(uid: string, ledgerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (move: NewInvestmentMove) => {
      if (!uid || !ledgerId) {
        return Promise.reject(
          new Error("Cannot move money: missing uid or ledger"),
        );
      }
      return createInvestmentMove(uid, ledgerId, move);
    },
    onSuccess: () => {
      void invalidateLedgers(queryClient, uid);
    },
  });
}
