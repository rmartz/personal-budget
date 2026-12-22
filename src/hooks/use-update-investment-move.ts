"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateLedgers } from "@/hooks/use-ledgers";
import type { NewInvestmentMove } from "@/lib/ledgers/investment-move";
import { updateInvestmentMove } from "@/services/investment-moves";

/** Saves an edit to a move between a ledger's cash and its investments (#1154). */
export function useUpdateInvestmentMove(uid: string, ledgerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, move }: { id: string; move: NewInvestmentMove }) => {
      if (!uid || !ledgerId) {
        return Promise.reject(
          new Error("Cannot edit the move: missing uid or ledger"),
        );
      }
      return updateInvestmentMove(uid, ledgerId, id, move);
    },
    onSuccess: () => {
      void invalidateLedgers(queryClient, uid);
    },
  });
}
