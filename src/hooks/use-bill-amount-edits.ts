"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";

import { LEAVE_WARNING_COPY } from "@/components/reconcile/leave-warning.copy";
import { invalidateBills } from "@/hooks/use-bills";
import { useWarnBeforeLeaving } from "@/hooks/use-warn-before-leaving";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import { updateTransactionAndGoalPurchase } from "@/services/goal-purchase";

interface BillAmountEdit extends FieldSave {
  /** Undefined while the input is blank, which counts as not edited. */
  amount: number | undefined;
}

/**
 * Edits of the varying Bills' payments on /reconcile (#1291), by payment id.
 * Each shows and counts at once, and is saved to the payment in its Ledger
 * when focus leaves its input, as an edit there would be: a varying Bill's
 * later payments then follow it. It stays laid over the stored payment until
 * the figures have it. A blank or $0 amount is dropped, since a payment
 * always has one, and so is one that changes nothing.
 */
export function useBillAmountEdits(uid: string) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Record<string, BillAmountEdit>>({});
  const lastEdit = useRef(0);

  // Only the edit that was sent: one typed since stays.
  const settle = useCallback(
    (id: string, edit: number, state: FieldSave["state"] | undefined) => {
      setEdits((current) => {
        const own = current[id];
        if (own?.edit !== edit) return current;
        return state === undefined
          ? Object.fromEntries(
              Object.entries(current).filter(([key]) => key !== id),
            )
          : { ...current, [id]: { ...own, state } };
      });
    },
    [],
  );

  const setAmount = (id: string, amount: number | undefined) => {
    lastEdit.current += 1;
    const edit = lastEdit.current;
    setEdits((current) => ({
      ...current,
      [id]: { amount, edit, state: "pending" },
    }));
  };

  /** Saves the payment's edit, if it has one waiting or refused. */
  const save = async (payment: LedgerBillPayment): Promise<void> => {
    const { date, description, id, ledgerId } = payment;
    const own = edits[id];
    if (own === undefined || own.state === "saving" || own.state === "saved")
      return;
    const { amount, edit } = own;
    if (amount === undefined || amount <= 0 || amount === payment.amount) {
      settle(id, edit, undefined);
      return;
    }
    settle(id, edit, "saving");
    try {
      await updateTransactionAndGoalPurchase(uid, ledgerId, id, {
        amount,
        date,
        description,
      });
    } catch {
      settle(id, edit, "failed");
      return;
    }
    settle(id, edit, "saved");
    await invalidateBills(queryClient, uid);
    settle(id, edit, undefined);
  };

  useWarnBeforeLeaving(
    Object.values(edits).some(({ state }) => state !== "saved")
      ? LEAVE_WARNING_COPY.unsavedEdits
      : undefined,
  );

  const amounts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(edits).map(([id, { amount }]) => [id, amount]),
      ),
    [edits],
  );
  return {
    amounts,
    save,
    saves: edits as Record<string, FieldSave>,
    setAmount,
  };
}

/** The payments with each entered edit laid over its stored amount. */
export function withBillAmounts(
  payments: LedgerBillPayment[],
  amounts: Record<string, number | undefined>,
): LedgerBillPayment[] {
  return payments.map((payment) => {
    const amount = amounts[payment.id];
    return amount === undefined || amount <= 0 || amount === payment.amount
      ? payment
      : { ...payment, amount, estimated: false };
  });
}
