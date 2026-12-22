"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateLedgers, ledgersQueryKey } from "@/hooks/use-ledgers";
import { RequestRefusedError } from "@/lib/http/request-refused-error";
import type { Ledger } from "@/lib/types";
import { createLedger, type NewLedger } from "@/services/ledgers";

export function useCreateLedger(uid: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: NewLedger) => {
      if (!uid) {
        return Promise.reject(
          // Nothing was sent, so nothing can have been saved.
          new RequestRefusedError(
            401,
            "Cannot create ledger: user is not authenticated",
          ),
        );
      }
      return createLedger(data);
    },
    onSuccess: async (ledger) => {
      // A list request already under way may predate the new ledger, and on a
      // first load invalidating would join it rather than start another.
      await queryClient.cancelQueries({ queryKey: ledgersQueryKey(uid) });
      // Add it to each cached list (one per posted-through day) so its own
      // page can show it before the refetch lands.
      queryClient.setQueriesData<Ledger[]>(
        { queryKey: ledgersQueryKey(uid) },
        (ledgers) =>
          // A refetch that finished first may already include it.
          ledgers
            ? [...ledgers.filter(({ id }) => id !== ledger.id), ledger]
            : undefined,
      );
      void invalidateLedgers(queryClient, uid);
    },
  });
}
