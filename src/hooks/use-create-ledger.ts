"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateLedgerInput, Ledger } from "@/lib/types";
import { createLedger } from "@/services/ledgers";

export function useCreateLedger(uid: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateLedgerInput) => {
      if (!uid) {
        return Promise.reject(
          new Error("Cannot create ledger: user is not authenticated"),
        );
      }
      return createLedger(data);
    },
    onSuccess: (ledger) => {
      // Add it to the cached list so its own page can show it before the
      // refetch lands.
      queryClient.setQueryData<Ledger[]>(["ledgers", uid], (ledgers) =>
        ledgers ? [...ledgers, ledger] : undefined,
      );
      void queryClient.invalidateQueries({ queryKey: ["ledgers", uid] });
    },
  });
}
