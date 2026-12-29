"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LEAVE_WARNING_COPY } from "@/components/reconcile/leave-warning.copy";
import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import { invalidateBills } from "@/hooks/use-bills";
import { useSaveFailureToasts } from "@/hooks/use-save-failure-toasts";
import { useWarnBeforeLeaving } from "@/hooks/use-warn-before-leaving";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import { updatePaymentAmount } from "@/services/payment-amount";

interface BillAmountEdit extends FieldSave {
  /** Undefined while the input is blank, which counts as not edited. */
  amount: number | undefined;
}

/**
 * Edits of the varying Bills' payments on /reconcile (#1291), by payment id.
 * Each shows and counts at once, and is saved to the payment in its Ledger
 * when focus leaves its input or its row goes away, as an edit there would
 * be: a varying Bill's later payments then follow it. It stays laid over the
 * stored payment until the figures have it. A blank or $0 amount is dropped,
 * since a payment always has one. One typed at the estimate is saved too,
 * which confirms a payment that has posted (`updateTransaction`).
 */
export function useBillAmountEdits(uid: string) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Record<string, BillAmountEdit>>({});
  const lastEdit = useRef(0);
  // Each payment's writes in turn: sent together, the older could land last.
  const lastWrite = useRef(new Map<string, Promise<void>>());

  // Each payment sent, for a retry once its row may have gone.
  const sent = useRef(new Map<string, LedgerBillPayment>());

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

  const isOnPage = useRef(false);
  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  // Once the page has gone no row or `failures` is left to show a failure, so
  // its toast stands alone, and its Retry sends the amount itself.
  const warnAfterLeaving = (payment: LedgerBillPayment, amount: number) => {
    const sendAgain = async () => {
      try {
        await updatePaymentAmount(uid, payment.ledgerId, payment.id, amount);
      } catch {
        warnAfterLeaving(payment, amount);
        return;
      }
      await invalidateBills(queryClient, uid);
    };
    showSaveFailureToast(failedMessage(payment), () => void sendAgain());
  };

  /**
   * Saves the payment's edit, if it has one waiting or refused. `payment` may
   * already have the edit laid over it (`withBillAmounts`), so its amount says
   * nothing about what is stored.
   */
  const save = async (payment: LedgerBillPayment): Promise<void> => {
    const { id, ledgerId } = payment;
    const own = edits[id];
    if (own === undefined || own.state === "saving" || own.state === "saved")
      return;
    const { amount, edit } = own;
    if (amount === undefined || amount <= 0) {
      settle(id, edit, undefined);
      return;
    }
    settle(id, edit, "saving");
    sent.current.set(id, payment);
    const earlier = lastWrite.current.get(id);
    const sendInTurn = async () => {
      await earlier;
      // A payment that has gone has nothing left to save the amount on: the
      // figures read next leave it out.
      await updatePaymentAmount(uid, ledgerId, id, amount);
    };
    const write = sendInTurn();
    // One that fails doesn't hold up the next.
    lastWrite.current.set(
      id,
      write.catch(() => undefined),
    );
    try {
      await write;
    } catch {
      if (isOnPage.current) settle(id, edit, "failed");
      else warnAfterLeaving(payment, amount);
      return;
    }
    settle(id, edit, "saved");
    await invalidateBills(queryClient, uid);
    await figuresRead(queryClient, uid);
    settle(id, edit, undefined);
  };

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
    const payment = sent.current.get(id);
    if (payment !== undefined) void latestSave.current(payment);
  }, []);
  const messageOf = useCallback((id: string) => {
    const payment = sent.current.get(id);
    return payment === undefined ? id : failedMessage(payment);
  }, []);
  useSaveFailureToasts(failures, retry, messageOf);
  // One still saving finishes when a link is followed, but not when the page
  // is closed.
  useWarnBeforeLeaving(
    Object.keys(failures).length > 0
      ? LEAVE_WARNING_COPY.unsavedEdits
      : undefined,
    Object.values(edits).some(({ state }) => state !== "saved"),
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

function failedMessage({ date, name }: LedgerBillPayment): string {
  return SAVE_FAILURE_TOAST_COPY.billPaymentFailed({
    day: formatCalendarDayNoYear(date),
    name,
  });
}

/**
 * Settles once every figure on screen has been read since it was invalidated.
 * A failed refetch keeps the last figures, so the saved amount must stay laid
 * over them until a later one succeeds.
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

/**
 * The payments with each entered edit laid over its stored amount. While any
 * edit is left, `held` gives the amounts from before the first one, which go in
 * `amountBeforeEdits`: rows stay on their accounts until every edit is saved, so
 * saving one can't move the row the next is being typed in.
 */
export function withBillAmounts(
  payments: LedgerBillPayment[],
  amounts: Record<string, number | undefined>,
  held?: ReadonlyMap<string, number>,
): LedgerBillPayment[] {
  return payments.map((stored) => {
    const before = held?.get(stored.id);
    const payment =
      before === undefined || before === stored.amount
        ? stored
        : { ...stored, amountBeforeEdits: before };
    const amount = amounts[payment.id];
    return amount === undefined || amount <= 0 || amount === payment.amount
      ? payment
      : {
          ...payment,
          amount,
          estimated: false,
          amountBeforeEdits: payment.amountBeforeEdits ?? payment.amount,
        };
  });
}
