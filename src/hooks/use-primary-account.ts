"use client";

import { useMemo } from "react";

import type { PrimaryPick } from "@/components/accounts/PrimaryAccountLine";
import { usePrimaryAccountSetting } from "@/hooks/use-primary-account-setting";
import { useReconciliation } from "@/hooks/use-reconciliation";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { payingAccounts } from "@/lib/expenses/paid-from";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { balanceEntryTimes } from "@/lib/reconciliation/recorded-trade-cash";
import { storedEntries } from "@/lib/reconciliation/stored-entries";

/**
 * The Primary account (#1212): the Everyday account the user pinned, else the
 * one Reconcile picks from this month's stored inputs, worked out as /reconcile
 * does so the two always agree. `primary` is undefined while Reconcile can't
 * pick yet (the month isn't fully entered) and nothing is pinned.
 */
export function usePrimaryAccount(
  uid: string,
  accounts: ReconciliationAccount[],
) {
  const { chosenPrimaryAccountId } = usePrimaryAccountSetting(uid);
  const month = currentReconciliationMonth();
  const stored = useStoredReconciliation(uid, month);
  const entries = useMemo(
    () => storedEntries(stored.data ?? undefined),
    [stored.data],
  );
  const enteredAt = useMemo(
    () => balanceEntryTimes(stored.data ?? undefined),
    [stored.data],
  );
  const { outcome } = useReconciliation(uid, month, entries, enteredAt);

  const pinned = payingAccounts(accounts).find(
    (a) => a.id === chosenPrimaryAccountId,
  );
  const pickedId = outcome.result?.primaryAccountId;
  const primary: PrimaryPick | undefined =
    pinned !== undefined
      ? { accountId: pinned.id, inferred: false }
      : pickedId !== undefined
        ? { accountId: pickedId, inferred: true }
        : undefined;

  return { chosenPrimaryAccountId, primary };
}
