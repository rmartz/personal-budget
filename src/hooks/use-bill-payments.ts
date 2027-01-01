"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateBills } from "@/hooks/use-bills";
import {
  deleteTransactionAndGoalPurchase,
  updateTransactionAndGoalPurchase,
} from "@/services/goal-purchase";

type PaymentEdit = Parameters<typeof updateTransactionAndGoalPurchase>[3];

interface EditPaymentArgs {
  data: PaymentEdit;
  id: string;
}

/**
 * Editing and skipping a Bill's payments away from its Ledger's page (#1323),
 * with the writes that page makes. Each settles once the figures on screen
 * are fresh, whether or not it saved.
 */
export function useBillPayments(uid: string, ledgerId: string) {
  const queryClient = useQueryClient();
  const refresh = () => invalidateBills(queryClient, uid);

  const { isPending: isEditing, mutateAsync: editPayment } = useMutation({
    mutationFn: ({ data, id }: EditPaymentArgs) =>
      updateTransactionAndGoalPurchase(uid, ledgerId, id, data),
    onSettled: refresh,
  });
  // Deleting a payment skips it: `writeDueBills` never writes it again.
  const { mutateAsync: skipPayment } = useMutation({
    mutationFn: (id: string) =>
      deleteTransactionAndGoalPurchase(uid, ledgerId, id),
    onSettled: refresh,
  });

  return { editPayment, isEditing, skipPayment };
}
