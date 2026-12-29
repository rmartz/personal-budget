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
import { ledgerFiguresRead } from "@/lib/reconciliation/ledger-figures-read";
import { updatePaymentAmount } from "@/services/payment-amount";

/** How long typing must pause before an amount is saved. */
export const BILL_AMOUNT_SAVE_DELAY_MS = 1000;

type Edits = Readonly<Record<string, BillAmountEdit>>;

/**
 * Edits of the varying Bills' payments on /reconcile (#1291), by payment id.
 * Each is saved to the payment in its Ledger once typing pauses, or at once
 * when focus leaves its input or the page or month is left, as an edit there
 * would be: a varying Bill's later payments then follow it. A payment has one
 * save under way at a time; an amount typed meanwhile is saved after it. A
 * blank or $0 amount is never saved, since a payment always has one, and
 * leaving the input puts back the amount it had.
 *
 * The figures show a saved amount once no Bill's input is being typed in:
 * it can change which account is Primary, and so move a row, or take it off
 * the page, under the user.
 */
export function useBillAmountEdits(uid: string, month: string) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Edits>({});
  // The same edits, for saves that finish after a later render or the page.
  const latest = useRef<Edits>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // The payment whose input is being typed in.
  const typingIn = useRef<string>(undefined);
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
    typingIn.current = id;
    change(id, { ...latest.current[id], payment, typed: { amount } });
    stopTimer(id);
    timers.current.set(
      id,
      setTimeout(() => void save(id), BILL_AMOUNT_SAVE_DELAY_MS),
    );
  };

  /** Saves the amount typed, unless one is being saved: it goes after it. */
  const save = async (id: string): Promise<void> => {
    stopTimer(id);
    const own = latest.current[id];
    if (own === undefined || own.sent?.state === "saving") return;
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
    let state: "failed" | "saved" = "saved";
    try {
      // A payment that has gone has nothing left to save the amount on: the
      // figures read next leave it out.
      await updatePaymentAmount(uid, payment.ledgerId, id, amount);
    } catch {
      state = "failed";
    }
    change(id, { payment, ...latest.current[id], sent: { ...sent, state } });
    // One still being typed waits for its own pause.
    if (!timers.current.has(id)) void save(id);
    await showSaved();
  };

  /** Reads the figures again, and drops the saved edits they then show. */
  const showSaved = async (): Promise<void> => {
    if (typingIn.current !== undefined) return;
    const saved = Object.entries(latest.current).flatMap(([id, { sent }]) =>
      sent?.state === "saved" ? [{ edit: sent.edit, id }] : [],
    );
    if (saved.length === 0) return;
    await invalidateBills(queryClient, uid);
    await ledgerFiguresRead(queryClient, uid);
    for (const { edit, id } of saved) {
      const own = latest.current[id];
      if (own?.sent?.edit === edit) change(id, { ...own, sent: undefined });
    }
  };

  /** Focus left the payment's input. */
  const leave = (id: string) => {
    if (typingIn.current === id) typingIn.current = undefined;
    const own = latest.current[id];
    if (own !== undefined && amountToSave(own) === undefined) {
      stopTimer(id);
      change(id, { ...own, typed: undefined });
    }
    void save(id);
    void showSaved();
  };

  const retry = (id: string) => {
    const own = latest.current[id];
    if (own?.sent?.state !== "failed") return;
    if (amountToSave(own) === undefined)
      change(id, { ...own, typed: { amount: own.sent.amount } });
    void save(id);
  };

  useSaveOnLeave(() => {
    for (const id of Object.keys(latest.current)) leave(id);
  }, month);

  const saves = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(edits).flatMap(([id, edit]) => {
          const own = billAmountSave(edit);
          return own === undefined ? [] : [[id, own]];
        }),
      ),
    [edits],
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
    leave,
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
