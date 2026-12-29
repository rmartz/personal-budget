"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LEAVE_WARNING_COPY } from "@/components/reconcile/leave-warning.copy";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import { invalidateBills } from "@/hooks/use-bills";
import { useHoldLinksWhileSaving } from "@/hooks/use-hold-links-while-saving";
import { useSaveFailureToasts } from "@/hooks/use-save-failure-toasts";
import { useSaveOnLeave } from "@/hooks/use-save-on-leave";
import { useWarnBeforeLeaving } from "@/hooks/use-warn-before-leaving";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import { updatePaymentAmount } from "@/services/payment-amount";

interface BillAmountEdit extends FieldSave {
  /** Undefined while the input is blank, which counts as not edited. */
  amount: number | undefined;
  payment: LedgerBillPayment;
}

/**
 * Edits of the varying Bills' payments on /reconcile (#1291), by payment id.
 * Each is saved to the payment in its Ledger when focus leaves its input, as
 * an edit there would be: a varying Bill's later payments then follow it. Its
 * input is locked while it saves, so a payment never has two saves under way,
 * and the figures change only once it is saved. An edit still being typed when
 * the page or its month is left is saved then. A blank or $0 amount is
 * dropped, since a payment always has one. One typed at the estimate is saved
 * too, which confirms a payment that has posted (`updateTransaction`).
 */
export function useBillAmountEdits(uid: string, month: string) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Record<string, BillAmountEdit>>({});
  const editCount = useRef(0);

  const setAmount = (
    payment: LedgerBillPayment,
    amount: number | undefined,
  ) => {
    if (edits[payment.id]?.state === "saving") return;
    editCount.current += 1;
    const edit = editCount.current;
    setEdits((current) => ({
      ...current,
      [payment.id]: { amount, edit, payment, state: "pending" },
    }));
  };

  // Only the edit that was sent: one typed since it was saved stays.
  const settle = (
    id: string,
    edit: number,
    state: FieldSave["state"] | undefined,
  ) => {
    setEdits((current) => {
      const own = current[id];
      if (own?.edit !== edit) return current;
      return state === undefined
        ? Object.fromEntries(
            Object.entries(current).filter(([key]) => key !== id),
          )
        : { ...current, [id]: { ...own, state } };
    });
  };

  /** Saves the payment's edit, if it has one waiting or failed. */
  const save = async (id: string): Promise<void> => {
    const own = edits[id];
    if (own === undefined || own.state === "saving" || own.state === "saved")
      return;
    const { amount, edit, payment } = own;
    if (amount === undefined || amount <= 0) {
      settle(id, edit, undefined);
      return;
    }
    settle(id, edit, "saving");
    try {
      // A payment that has gone has nothing left to save the amount on: the
      // figures read next leave it out.
      await updatePaymentAmount(uid, payment.ledgerId, id, amount);
    } catch {
      settle(id, edit, "failed");
      return;
    }
    settle(id, edit, "saved");
    await invalidateBills(queryClient, uid);
    await figuresRead(queryClient, uid);
    settle(id, edit, undefined);
  };

  useSaveOnLeave(() => {
    for (const [id, { state }] of Object.entries(edits)) {
      if (state === "pending") void save(id);
    }
  }, month);

  // A row shows its own failure, but it may have gone with its month.
  const failures = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(edits).flatMap(([id, { edit, state }]) =>
          state === "failed" ? [[id, [edit]]] : [],
        ),
      ),
    [edits],
  );
  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  });
  const retry = useCallback((id: string) => {
    void latestSave.current(id);
  }, []);
  const messageOf = useCallback(
    (id: string) => {
      const payment = edits[id]?.payment;
      return payment === undefined ? id : failedMessage(payment);
    },
    [edits],
  );
  useSaveFailureToasts(failures, retry, messageOf);

  const states = Object.values(edits).map(({ state }) => state);
  const hasFailed = states.includes("failed");
  useWarnBeforeLeaving(
    hasFailed ? LEAVE_WARNING_COPY.unsavedEdits : undefined,
    states.some((state) => state !== "saved"),
  );
  useHoldLinksWhileSaving({
    hasFailed,
    isSaving: states.includes("saving"),
    warning: LEAVE_WARNING_COPY.stillSaving,
  });

  const amounts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(edits).map(([id, { amount }]) => [id, amount]),
      ),
    [edits],
  );
  return {
    /** What each edited input shows until the figures have its amount. */
    amounts,
    save,
    saves: edits as Record<string, FieldSave>,
    setAmount,
  };
}

function failedMessage({ date, name }: LedgerBillPayment): string {
  return SAVE_FAILURE_TOAST_COPY.billPaymentFailed({
    day: formatCalendarDayNoYear(date),
    name,
  });
}

/**
 * Settles once every figure on screen has been read since it was invalidated.
 * A failed refetch keeps the last figures, so the saved amount must stay in
 * its input until a later one succeeds.
 */
function figuresRead(queryClient: QueryClient, uid: string): Promise<void> {
  const cache = queryClient.getQueryCache();
  const areRead = () =>
    cache
      .findAll({ queryKey: ["ledger-figures", uid], type: "active" })
      .every(({ state }) => !state.isInvalidated);
  if (areRead()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = cache.subscribe(() => {
      if (!areRead()) return;
      unsubscribe();
      resolve();
    });
  });
}
