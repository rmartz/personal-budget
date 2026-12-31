"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";

import { LEAVE_WARNING_COPY } from "@/components/reconcile/leave-warning.copy";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import { invalidateBills } from "@/hooks/use-bills";
import { useHoldLinksWhileSaving } from "@/hooks/use-hold-links-while-saving";
import { useSaveFailureToasts } from "@/hooks/use-save-failure-toasts";
import { useSaveOnLeave } from "@/hooks/use-save-on-leave";
import { useWarnBeforeLeaving } from "@/hooks/use-warn-before-leaving";
import { formatCalendarDayNoYear } from "@/lib/dates";
import {
  amountToSave,
  type BillAmountEdit,
  billAmountSave,
  shownAmount,
} from "@/lib/reconciliation/bill-amount-edit";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import { SAVED_MARK_MS } from "@/lib/reconciliation/input-draft-store";
import { ledgerFiguresRead } from "@/lib/reconciliation/ledger-figures-read";
import { saveInOrder } from "@/lib/save-order";
import { updatePaymentAmount } from "@/services/payment-amount";

/** How long typing must pause before an amount is saved. */
export const BILL_AMOUNT_SAVE_DELAY_MS = 1000;

type Edits = Readonly<Record<string, BillAmountEdit>>;

/**
 * Edits of the varying Bills' payments on /reconcile (#1291), by payment id.
 * Each is saved to the payment in its Ledger once typing pauses, or at once
 * when focus leaves its input or the page or month is left, as an edit there
 * would be: a varying Bill's later payments then follow it. A payment has one
 * save under way at a time, one from an earlier visit counted
 * (`saveInOrder`); an amount typed meanwhile is saved after it. A blank or $0
 * amount is never saved, since a payment always has one, and leaving the input
 * puts back the amount it had.
 */
export function useBillAmountEdits(uid: string, month: string) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Edits>({});
  // The same edits, for saves that finish after a later render or the page.
  const latest = useRef<Edits>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Each payment just saved, with that save's number, for its mark.
  const [marks, setMarks] = useState<Readonly<Record<string, number>>>({});
  const saveCount = useRef(0);

  const change = (id: string, next: BillAmountEdit) => {
    const others = Object.entries(latest.current).filter(([key]) => key !== id);
    const isEmpty = next.sent === undefined && next.typed === undefined;
    latest.current = Object.fromEntries(
      isEmpty ? others : [...others, [id, next]],
    );
    setEdits(latest.current);
  };

  const stopTimer = (id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  };

  const setAmount = (
    payment: LedgerBillPayment,
    amount: number | undefined,
  ) => {
    const { id } = payment;
    change(id, { ...latest.current[id], payment, typed: { amount } });
    stopTimer(id);
    timers.current.set(
      id,
      setTimeout(() => void save(id), BILL_AMOUNT_SAVE_DELAY_MS),
    );
  };

  /**
   * Saves the amount typed. While one is being saved it goes after it, which
   * is once that returns, or if `isLeaving` in line behind it now: ahead of
   * what the user enters on coming back.
   */
  const save = async (id: string, isLeaving = false): Promise<void> => {
    stopTimer(id);
    const own = latest.current[id];
    if (own === undefined) return;
    if (own.sent?.state === "saving" && !isLeaving) return;
    const amount = amountToSave(own);
    if (amount === undefined) return;
    const { payment } = own;
    if (own.sent?.state === "saved" && own.sent.amount === amount) {
      change(id, { payment, sent: own.sent });
      return;
    }
    saveCount.current += 1;
    const sent = { amount, edit: saveCount.current };
    change(id, { payment, sent: { ...sent, state: "saving" } });
    let state: "failed" | "gone" | "saved";
    try {
      const isSaved = await saveInOrder(
        `bill-payment/${uid}/${payment.ledgerId}/${id}`,
        () => updatePaymentAmount(uid, payment.ledgerId, id, amount),
      );
      // A payment that has gone has nothing left to save the amount on: the
      // figures read next leave it out.
      state = isSaved ? "saved" : "gone";
    } catch {
      state = "failed";
    }
    // Unless a later amount was sent as the month was left, whose save then
    // says how the payment stands.
    if (latest.current[id]?.sent?.edit === sent.edit) {
      change(id, { ...latest.current[id], sent: { ...sent, state } });
      // One still being typed waits for its own pause.
      if (!timers.current.has(id)) void save(id);
    }
    if (state === "failed") return;
    if (state === "saved") markSaved(id, sent.edit);
    await invalidateBills(queryClient, uid);
    await ledgerFiguresRead(queryClient, uid);
    const now = latest.current[id];
    if (now?.sent?.edit === sent.edit) change(id, { ...now, sent: undefined });
  };

  const markSaved = (id: string, edit: number) => {
    setMarks((current) => ({ ...current, [id]: edit }));
    setTimeout(() => {
      setMarks((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([, marked]) => marked !== edit),
        ),
      );
    }, SAVED_MARK_MS);
  };

  /** Focus left the payment's input. */
  const leave = (id: string, isLeaving = false) => {
    const own = latest.current[id];
    if (own !== undefined && amountToSave(own) === undefined) {
      stopTimer(id);
      change(id, { ...own, typed: undefined });
    }
    void save(id, isLeaving);
  };

  const retry = (id: string) => {
    const own = latest.current[id];
    if (own?.sent?.state !== "failed") return;
    if (amountToSave(own) === undefined)
      change(id, { ...own, typed: { amount: own.sent.amount } });
    void save(id);
  };

  useSaveOnLeave(() => {
    for (const id of Object.keys(latest.current)) leave(id, true);
  }, month);

  const saves = useMemo(
    () =>
      Object.fromEntries(
        [...new Set([...Object.keys(marks), ...Object.keys(edits)])].flatMap(
          (id) => {
            const own = billAmountSave(edits[id], marks[id]);
            return own === undefined ? [] : [[id, own]];
          },
        ),
      ),
    [edits, marks],
  );
  // A row shows its own failure, but it may have gone with its month.
  const failures = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(saves).flatMap(([id, { edit, state }]) =>
          state === "failed" ? [[id, [edit]]] : [],
        ),
      ),
    [saves],
  );
  useSaveFailureToasts(failures, retry, (id) => {
    const payment = latest.current[id]?.payment;
    return payment === undefined ? id : failedMessage(payment);
  });

  const hasFailed = Object.keys(failures).length > 0;
  const isSaving = Object.values(saves).some(
    ({ state }) => state === "pending" || state === "saving",
  );
  useWarnBeforeLeaving(
    hasFailed ? LEAVE_WARNING_COPY.unsavedEdits : undefined,
    isSaving,
  );
  useHoldLinksWhileSaving({
    hasFailed,
    isSaving,
    // A tapped link doesn't take focus from the input on a phone.
    saveNow: () => {
      for (const id of Object.keys(latest.current)) void save(id);
    },
    warning: LEAVE_WARNING_COPY.stillSaving,
  });

  const amounts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(edits).map(([id, edit]) => [id, shownAmount(edit)]),
      ),
    [edits],
  );
  return {
    /** What each edited input shows until the figures have its amount. */
    amounts,
    leave: (id: string) => {
      leave(id);
    },
    retry,
    saves,
    setAmount,
  };
}

function failedMessage({ date, name }: LedgerBillPayment): string {
  return SAVE_FAILURE_TOAST_COPY.billPaymentFailed({
    day: formatCalendarDayNoYear(date),
    name,
  });
}
