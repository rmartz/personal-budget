"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { deleteInvestmentAccount } from "@/services/investment-accounts";

/**
 * Deletes a holding, then waits for the Investments page's figures to refetch.
 * A failed refetch doesn't reject: the save itself worked, and
 * `useInvestmentsSummary` reports it as `refreshFailed`.
 */
export function useDeleteInvestmentAccount(uid: string) {
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);

  const deleteOne = async (id: string): Promise<void> => {
    if (!uid) {
      throw new Error(
        "Cannot delete investment account: user is not authenticated",
      );
    }
    setIsDeleting(true);
    try {
      await deleteInvestmentAccount(uid, id);
      await queryClient.invalidateQueries({
        queryKey: ["investments-summary", uid],
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return { deleteOne, isDeleting };
}
