"use client";

import { useRef, useState } from "react";

import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * The ledger's free money for a goal's "Already saved" (#849), while it can
 * change: an amount above it is allowed, with a warning.
 */
export interface AlreadySavedFreeMoney {
  /** The ledger's free money when the goal was created, in dollars. */
  freeMoney: number;
}

/**
 * Loads, each time a goal's edit dialog opens, the ledger's free money for
 * its "Already saved" (#849), or `undefined` once it can no longer change.
 */
export type LoadAlreadySaved = (
  goal: FundedSavingsGoal,
) => Promise<AlreadySavedFreeMoney | undefined>;

/**
 * Edit goal's "Already saved" (#849): `start` resets it to the goal's own
 * and loads whether it can still change (`load`). Until that answers, or if
 * it fails or says no, `limit` is undefined and the field stays hidden; the
 * save checks again. A load from an earlier opening never lands in a later
 * one.
 */
export function useAlreadySaved(
  openingAmount: number | undefined,
  load: (() => Promise<AlreadySavedFreeMoney | undefined>) | undefined,
) {
  const [amount, setAmount] = useState(openingAmount);
  const [limit, setLimit] = useState<AlreadySavedFreeMoney | undefined>();
  const opening = useRef(0);

  const start = () => {
    setAmount(openingAmount);
    setLimit(undefined);
    if (load === undefined) return;
    opening.current += 1;
    const current = opening.current;
    const fetchLimit = async () => {
      try {
        const loaded = await load();
        if (opening.current === current) setLimit(loaded);
      } catch {
        // Hidden: the save checks again.
      }
    };
    void fetchLimit();
  };

  return {
    amount,
    /** Whether the amount differs from the goal's own, so it is saved. */
    changed: limit !== undefined && (amount ?? 0) !== (openingAmount ?? 0),
    limit,
    setAmount,
    start,
  };
}
