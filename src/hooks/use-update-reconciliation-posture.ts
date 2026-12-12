"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { Posture } from "@/lib/firebase/schema/investments";
import { updateUserSettings } from "@/services/user-settings";

/**
 * Saves the posture, then waits for the Investments page's figures to refetch.
 * A failed refetch doesn't reject: the save itself worked, and
 * `useInvestmentsSummary` reports it as `refreshFailed`.
 */
export function useUpdateReconciliationPosture(uid: string) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setPosture = async (posture: Posture): Promise<void> => {
    if (!uid) {
      throw new Error("Cannot update posture: user is not authenticated");
    }
    setIsSubmitting(true);
    try {
      await updateUserSettings(uid, { reconciliationPosture: posture });
      await queryClient.invalidateQueries({
        queryKey: ["investments-summary", uid],
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return { setPosture, isSubmitting };
}
