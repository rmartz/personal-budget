"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { AddExpenseInput } from "@/components/ledger-transactions/AddExpenseDialog";
import { invalidateLedgers } from "@/hooks/use-ledgers";
import { createExpense } from "@/services/transactions";

export function useCreateTransaction(uid: string, ledgerId: string) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const addExpense = async (data: AddExpenseInput): Promise<void> => {
    if (!uid || !ledgerId) {
      throw new Error("Cannot create transaction: missing uid or ledgerId");
    }
    setIsSubmitting(true);
    try {
      await createExpense(uid, ledgerId, data);
      void invalidateLedgers(queryClient, uid);
    } finally {
      setIsSubmitting(false);
    }
  };

  return { addExpense, isSubmitting };
}
