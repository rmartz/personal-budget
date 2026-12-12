"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { updateInvestmentAccount } from "@/services/investment-accounts";

/**
 * Updates a holding, then waits for the Investments page's figures to refetch.
 * A failed refetch doesn't reject: the save itself worked, and
 * `useInvestmentsSummary` reports it as `refreshFailed`.
 */
export function useUpdateInvestmentAccount(uid: string) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateOne = async (
    id: string,
    data: Partial<Omit<InvestmentAccount, "id">>,
  ): Promise<void> => {
    if (!uid) {
      throw new Error(
        "Cannot update investment account: user is not authenticated",
      );
    }
    setIsSubmitting(true);
    try {
      await updateInvestmentAccount(uid, id, data);
      await queryClient.invalidateQueries({
        queryKey: ["investments-summary", uid],
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return { updateOne, isSubmitting };
}
