"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { applyInvestmentsChange } from "@/hooks/apply-investments-change";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { HoldingValueSaveError } from "@/lib/reconciliation/holding-value-save-error";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { createInvestmentAccount } from "@/services/investment-accounts";
import { patchReconciliation } from "@/services/reconciliations";

/**
 * Adds a holding and shows the change on the Investments page. A current
 * value entered with it (#1132) is then saved as the holding's balance for
 * the month it was created in, through Reconcile's own write, exactly as if
 * typed there. If that write fails, the holding is kept and `valuePending`
 * is true: saving again saves only the value, so a retry never adds the
 * holding twice. If the month has closed, no retry can enter it, so the
 * holding is let go. Call `close` when the dialog closes.
 */
export function useCreateInvestmentAccount(uid: string) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The holding this dialog added whose value is still to be saved.
  const added = useRef<InvestmentAccount | undefined>(undefined);
  const [valuePending, setValuePending] = useState(false);
  const settle = (holding: InvestmentAccount | undefined) => {
    added.current = holding;
    setValuePending(holding !== undefined);
  };

  const addHolding = async (
    data: Omit<InvestmentAccount, "createdMonth" | "id">,
  ): Promise<InvestmentAccount> => {
    const created = await createInvestmentAccount(uid, {
      ...data,
      createdMonth: currentReconciliationMonth(),
    });
    applyInvestmentsChange(queryClient, uid, ({ accounts }) => ({
      // A refetch already under way may have picked up the new holding.
      accounts: [
        ...accounts.filter((account) => account.id !== created.id),
        created,
      ],
    }));
    return created;
  };

  const saveValue = async (holding: InvestmentAccount, value: number) => {
    try {
      // Always set on a holding added here; the fallback only satisfies the type.
      await patchReconciliation(
        holding.createdMonth ?? currentReconciliationMonth(),
        {
          holdingBalances: { [holding.id]: value },
        },
      );
    } catch (error) {
      const monthClosed = error instanceof MonthClosedError;
      settle(monthClosed ? undefined : holding);
      throw new HoldingValueSaveError(error, monthClosed);
    }
    void queryClient.invalidateQueries({ queryKey: ["reconciliation", uid] });
    // Refetched in place, keeping the page's figures meanwhile; this also
    // replaces a refetch started before the value was saved.
    void queryClient.invalidateQueries({
      queryKey: ["investments-summary", uid],
    });
  };

  const createOne = async (
    data: Omit<InvestmentAccount, "createdMonth" | "id">,
    currentValue?: number,
  ): Promise<InvestmentAccount> => {
    if (!uid) {
      throw new Error(
        "Cannot create investment account: user is not authenticated",
      );
    }
    setIsSubmitting(true);
    try {
      const holding = added.current ?? (await addHolding(data));
      if (currentValue !== undefined) await saveValue(holding, currentValue);
      settle(undefined);
      return holding;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    close: () => {
      settle(undefined);
    },
    createOne,
    isSubmitting,
    valuePending,
  };
}
