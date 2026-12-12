"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { createInvestmentAccount } from "@/services/investment-accounts";

/**
 * Adds a holding, then waits for the Investments page's figures to refetch.
 * A failed refetch doesn't reject: the save itself worked, and
 * `useInvestmentsSummary` reports it as `refreshFailed`.
 *
 * The schema requires `currentPercent`, but nothing displays it and users
 * aren't asked for it, so a new holding stores 0 until #668 derives it from
 * reconciliation snapshots.
 */
export function useCreateInvestmentAccount(uid: string) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const createOne = async (
    data: Omit<InvestmentAccount, "currentPercent" | "id">,
  ): Promise<InvestmentAccount> => {
    if (!uid) {
      throw new Error(
        "Cannot create investment account: user is not authenticated",
      );
    }
    setIsSubmitting(true);
    try {
      const created = await createInvestmentAccount(uid, {
        ...data,
        currentPercent: 0,
      });
      await queryClient.invalidateQueries({
        queryKey: ["investments-summary", uid],
      });
      return created;
    } finally {
      setIsSubmitting(false);
    }
  };

  return { createOne, isSubmitting };
}
