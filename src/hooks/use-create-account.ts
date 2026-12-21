"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { CreateAccountInput } from "@/components/accounts/CreateAccountDialog";
import { accountBalancesQueryKey } from "@/hooks/use-account-balances";
import { useRecordKey } from "@/hooks/use-record-key";
import type { CreateAccountBody } from "@/lib/accounts/schema";
import { isUnclearFailure } from "@/lib/http/request-refused-error";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { createReconciliationAccount } from "@/services/reconciliation-accounts";

function requestBody(
  key: string,
  input: CreateAccountInput,
): CreateAccountBody {
  return {
    id: key,
    name: input.name,
    ...(input.startingBalance !== undefined
      ? {
          startingBalance: {
            amount: input.startingBalance,
            month: currentReconciliationMonth(),
          },
        }
      : {}),
    targetFloat: input.targetFloat,
    tier: input.type,
  };
}

/**
 * Adds accounts from the Accounts page's dialog. Every attempt at one account
 * sends the same key, so a retry can't add two (#985). After an attempt that
 * may have been saved, the dialog only offers Try again, and that resends the
 * first request exactly, starting balance month included, even if the month
 * has turned since. Call `close` when the dialog closes.
 */
export function useCreateAccount(uid: string) {
  const queryClient = useQueryClient();
  const { key, renew } = useRecordKey();
  // The request an attempt that may have been saved sent.
  const [unclearRequest, setUnclearRequest] = useState<CreateAccountBody>();

  function refresh() {
    // The balances aren't live. The accounts and month are refreshed too,
    // in case their live updates have failed.
    for (const queryKey of [
      ["reconciliationAccounts", uid],
      ["reconciliation", uid],
      accountBalancesQueryKey(uid),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
    // Investments loads its figures once, so drop them to load afresh.
    void queryClient.resetQueries({ queryKey: ["investments-summary"] });
  }

  async function create(input: CreateAccountInput): Promise<void> {
    const body = unclearRequest ?? requestBody(key, input);
    try {
      await createReconciliationAccount(body);
    } catch (error) {
      setUnclearRequest(isUnclearFailure(error) ? body : undefined);
      throw error;
    }
    setUnclearRequest(undefined);
    refresh();
  }

  /** The next account gets a new key. After an unclear attempt, the lists show whether it was added. */
  function close() {
    if (unclearRequest !== undefined) refresh();
    setUnclearRequest(undefined);
    renew();
  }

  return { close, create };
}
