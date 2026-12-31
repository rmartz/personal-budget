"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import { LEAVE_WARNING_COPY } from "@/components/reconcile/leave-warning.copy";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import { useSaveFailureToasts } from "@/hooks/use-save-failure-toasts";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { useWarnBeforeLeaving } from "@/hooks/use-warn-before-leaving";
import { formatIsoMonthLong } from "@/lib/dates";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import {
  balanceEntryTimes,
  enteredWithEdits,
} from "@/lib/reconciliation/balance-entry-times";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import {
  draftDays,
  draftValues,
  fieldSaves,
  saveFailures,
  saveStatus,
} from "@/lib/reconciliation/input-draft-status";
import { InputDraftStore } from "@/lib/reconciliation/input-draft-store";
import {
  type AmountGroup,
  amountKey,
  type CardBalanceField,
  cardBalanceKey,
  paidBillKey,
  shownInputs,
} from "@/lib/reconciliation/input-fields";
import { patchReconciliation } from "@/services/reconciliations";

const CARD_FIELDS: CardBalanceField[] = ["statementBalance", "totalBalance"];

function monthFailed(month: string): string {
  return SAVE_FAILURE_TOAST_COPY.monthFailed({
    month: formatIsoMonthLong(month),
  });
}

/**
 * The month's inputs on /reconcile. Each edit shows at once and is saved on its
 * own after typing pauses, on `flush` (blur, month change) and when the page is
 * hidden. The stored inputs update live, so a value entered elsewhere shows
 * here unless this page has an edit of the same field still unsaved.
 */
export function useReconciliationInputs(uid: string, month: string) {
  const stored = useStoredReconciliation(uid, month);
  const queryClient = useQueryClient();
  const [store] = useState(
    () =>
      new InputDraftStore(async (m, patch, options) => {
        const storedAt = await patchReconciliation(m, patch, options);
        // Investments loads its figures once, so drop them to load afresh.
        void queryClient.resetQueries({ queryKey: ["investments-summary"] });
        return storedAt;
      }),
  );
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const storedInputs = stored.data ?? undefined;
  const updatedAt = storedInputs?.updatedAt;

  useEffect(() => {
    store.settle(month, updatedAt);
  }, [month, snapshot, store, updatedAt]);

  const failures = useMemo(() => saveFailures(snapshot), [snapshot]);
  const retryMonth = useCallback(
    (m: string) => {
      store.retry(m);
    },
    [store],
  );
  useSaveFailureToasts(failures, retryMonth, monthFailed);
  // A failed edit would be lost with the page, so leaving asks first.
  useWarnBeforeLeaving(
    Object.keys(failures).length > 0
      ? LEAVE_WARNING_COPY.unsavedEdits
      : undefined,
  );

  // Send what is waiting as the page goes away, in a request that outlives it.
  useEffect(() => {
    const onPageHide = () => {
      store.flush(undefined, { keepalive: true });
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      // Leaving the page is the last chance for failed edits too.
      store.flush(undefined, { keepalive: true });
      store.dispose();
    };
  }, [store]);

  const edits = useMemo(() => draftValues(snapshot, month), [month, snapshot]);
  const shown = useMemo(
    () => shownInputs(storedInputs, edits),
    [edits, storedInputs],
  );

  const enteredAt = useMemo(() => {
    const times = balanceEntryTimes(storedInputs);
    const cashEdits = draftDays(snapshot, month, "accountBalances");
    const holdingEdits = draftDays(snapshot, month, "holdingBalances");
    return {
      cash: enteredWithEdits(times.cash, Object.keys(cashEdits)),
      // A cleared balance has no entry day, as once it is saved.
      cashDays: Object.fromEntries(
        Object.entries({ ...times.cashDays, ...cashEdits }).filter(
          ([id]) => shown.accountBalances[id] !== undefined,
        ),
      ),
      holdings: enteredWithEdits(times.holdings, Object.keys(holdingEdits)),
    };
  }, [month, shown, snapshot, storedInputs]);

  return {
    /**
     * When each cash and holding balance was last saved, an unsaved edit
     * counting as entered now: a trade recorded after it isn't in that
     * balance yet (#1210), and a Bill dated before its day has been paid from
     * it (#1352).
     */
    enteredAt,
    /** The month as it closed; absent while it is open. */
    closed: storedInputs?.closed,
    /** The month has closed, but its snapshot can't be read. */
    closedUnreadable: storedInputs?.closedUnreadable === true,
    error: stored.error,
    /** How each field's latest edit is saving, by field key. */
    fieldSaves: fieldSaves(snapshot, month),
    /** The month's inputs have loaded, or it has none. */
    isLoaded: stored.data !== undefined,
    /** The month has a stored record: something was entered for it. */
    hasRecord: storedInputs !== undefined,
    /** The server refused an edit to this month because it has ended. */
    isRefused: snapshot.refusedMonths.has(month),
    /** Sends this month's waiting edits now. */
    flush: () => {
      store.flush(month);
    },
    /** Sends every month's waiting edits now, before changing month. */
    flushAll: () => {
      store.flush();
    },
    /** Resends this month's failed edits, as its toast's Retry does. */
    retry: () => {
      retryMonth(month);
    },
    saveStatus: saveStatus(snapshot, month),
    setAmount: (group: AmountGroup, id: string, amount: number | undefined) => {
      store.edit(month, amountKey(group, id), amount);
    },
    /** Enters a cash balance again as it is, as today's (#1352), at once. */
    reenterAccountBalance: (accountId: string) => {
      store.edit(
        month,
        amountKey("accountBalances", accountId),
        shown.accountBalances[accountId],
      );
      store.flush(month);
    },
    /**
     * Checks or unchecks a Bill payment's Paid box (#1352), and saves it at
     * once. Setting it to what the entry day says takes the correction away.
     * Not paid is tied to the balance the payment is still in, so it lapses
     * once that account's balance is entered on a later day
     * (`countedBills`).
     */
    setBillPaid: (
      {
        accountId,
        id,
        isPaidByEntryDay,
      }: Pick<PlacedBillPayment, "accountId" | "id" | "isPaidByEntryDay">,
      isPaid: boolean,
    ) => {
      const enteredOn = enteredAt.cashDays[accountId];
      const notPaid =
        enteredOn === undefined ? undefined : { accountId, enteredOn };
      store.edit(
        month,
        paidBillKey(id),
        isPaid === isPaidByEntryDay ? undefined : isPaid || notPaid,
      );
      store.flush(month);
    },
    /** Saves only the balance that changed, so the other is left as stored. */
    setCardBalances: (cardId: string, balances: CardBalances) => {
      for (const field of CARD_FIELDS) {
        if (balances[field] !== shown.cardBalances[cardId]?.[field]) {
          store.edit(month, cardBalanceKey(cardId, field), balances[field]);
        }
      }
    },
    shown,
    updatedAt,
  };
}
