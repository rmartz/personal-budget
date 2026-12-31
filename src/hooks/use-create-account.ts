"use client";

import { useQueryClient } from "@tanstack/react-query";

import type { CreateAccountInput } from "@/components/accounts/CreateAccountDialog";
import { accountBalancesQueryKey } from "@/hooks/use-account-balances";
import { useIdempotentCreate } from "@/hooks/use-idempotent-create";
import type { CreateAccountBody } from "@/lib/accounts/schema";
import { todayCalendarDay } from "@/lib/dates";
import type { WithCreatedMonth } from "@/lib/firebase/schema/created-month";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { createReconciliationAccount } from "@/services/reconciliation-accounts";

function requestBody(
  key: string,
  input: CreateAccountInput,
): WithCreatedMonth<CreateAccountBody> {
  const month = currentReconciliationMonth();
  return {
    createdMonth: month,
    id: key,
    name: input.name,
    ...(input.startingBalance !== undefined
      ? {
          startingBalance: {
            amount: input.startingBalance,
            enteredOn: todayCalendarDay(),
            month,
          },
        }
      : {}),
    targetFloat: input.targetFloat,
    tier: input.type,
  };
}

/**
 * Adds accounts from the Accounts page's dialog through
 * `useIdempotentCreate`, so a retry can't add two (#985). A retry resends the
 * first request exactly, its month and day included, even if either has
 * turned since. Call `close` when the dialog closes.
 */
export function useCreateAccount(uid: string) {
  const queryClient = useQueryClient();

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

  const { close, create, mustRetry } = useIdempotentCreate({
    refresh,
    send: createReconciliationAccount,
  });

  return {
    close,
    create: async (input: CreateAccountInput) => {
      await create((key) => requestBody(key, input));
      refresh();
    },
    mustRetry,
  };
}
