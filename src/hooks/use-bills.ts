"use client";

import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";

import { keepAcrossDays } from "@/hooks/keep-across-days";
import { invalidateLedgers } from "@/hooks/use-ledgers";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { type BillEntry, billsPaidFrom } from "@/lib/bills/bill-entry";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import { getBillHistory, getBills } from "@/services/bill-lists";
import { createBill, updateBill } from "@/services/bills";
import { deleteLedgerRecord } from "@/services/goal-lifecycle";

const NO_BILLS: BillEntry[] = [];

/**
 * Refetches everything a Bill or its payments show in outside their Ledger:
 * the Bills, Reconcile's figures and the ledgers' balances. Settles once the
 * figures on screen are fresh. A first read still under way is cancelled, not
 * joined: it may have been answered before the change it is to show.
 */
export async function invalidateBills(
  queryClient: QueryClient,
  uid: string,
): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: ["bills", uid] }),
    queryClient.cancelQueries({ queryKey: ["ledger-figures", uid] }),
  ]);
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["bills", uid] }),
    queryClient.invalidateQueries({ queryKey: ["ledger-figures", uid] }),
    invalidateLedgers(queryClient, uid),
  ]);
}

/** Every Ledger's Bills (#1291), read through `/api/bills`. */
export function useBills(uid: string) {
  const postedThrough = usePostedThroughDay();
  const queryKey = ["bills", uid, "list", postedThrough];
  const { data, error, isPending } = useQuery({
    enabled: uid.length > 0,
    placeholderData: keepAcrossDays<BillEntry[]>(queryKey),
    queryFn: () => getBills(postedThrough),
    queryKey,
  });
  const loadedPaidFrom = useMemo(() => data && billsPaidFrom(data), [data]);
  return {
    bills: data ?? NO_BILLS,
    // A failed refetch keeps the last list.
    error: data === undefined ? (error ?? undefined) : undefined,
    // Not react-query's own `isLoading`, which is false while a first load
    // waits for the network and would look like "no Bills".
    isLoading: uid.length > 0 && isPending,
    /** What each Bill is paid from; undefined until the Bills load. */
    loadedPaidFrom,
  };
}

/** One Bill with its payments (#1291); `history` is undefined if there is none. */
export function useBillHistory(uid: string, id: string) {
  const postedThrough = usePostedThroughDay();
  const queryKey = ["bills", uid, "history", id, postedThrough];
  const { data, error, isPending } = useQuery({
    enabled: uid.length > 0,
    placeholderData: keepAcrossDays(queryKey),
    queryFn: () => getBillHistory(id, postedThrough),
    queryKey,
  });
  return {
    error: data === undefined ? (error ?? undefined) : undefined,
    history: data ?? undefined,
    isLoading: uid.length > 0 && isPending,
  };
}

/**
 * Adding, editing and deleting a Bill away from its Ledger's page, each
 * settling once the pages' figures are fresh.
 */
export function useBillActions(uid: string) {
  const queryClient = useQueryClient();
  const refresh = () => invalidateBills(queryClient, uid);
  return {
    addBill: async (ledgerId: string, input: NewBillInput) => {
      await createBill(uid, ledgerId, input);
      await refresh();
    },
    deleteBill: async (ledgerId: string, id: string) => {
      await deleteLedgerRecord(uid, ledgerId, id);
      await refresh();
      // A list no page shows is only marked stale: dropped, it can't show the
      // deleted Bill for a moment when the Bills page opens next.
      queryClient.removeQueries({
        queryKey: ["bills", uid, "list"],
        type: "inactive",
      });
    },
    editBill: async (ledgerId: string, id: string, input: BillInput) => {
      await updateBill(uid, ledgerId, id, input);
      await refresh();
    },
  };
}
