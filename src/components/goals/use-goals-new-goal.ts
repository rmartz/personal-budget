"use client";

import { useMemo, useState } from "react";

import type { NewSavingsGoalDialogProps } from "@/components/savings-goals/NewSavingsGoalDialog";
import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";
import { budgetOpeningFreeMoney } from "@/lib/budgets/budget-opening";
import type { Ledger } from "@/lib/types";
import { createNewGoal } from "@/services/savings-goals";

/**
 * New goal opened from the Goals page (#1115), where the user picks the
 * goal's ledger in the dialog; someone with one ledger isn't asked. It starts on the ledger the page is filtered
 * to, else the first ledger, and the cash-cap warning and "Already saved"
 * follow the ledger picked, as they do from that ledger's own page.
 *
 * Returns `openDialog`, undefined while there is no ledger to add to, and the
 * props for `NewSavingsGoalDialog`.
 */
export function useGoalsNewGoal(
  uid: string,
  ledgers: Ledger[],
  ledgerFilter: string | undefined,
) {
  // When the dialog opened, while it is open: the moment "Already saved"
  // free money stands for, as on the ledger page.
  const [openedAt, setOpenedAt] = useState<Date | undefined>(undefined);
  const [ledgerId, setLedgerId] = useState("");
  const defaultLedgerId =
    ledgers.find((ledger) => ledger.id === ledgerFilter)?.id ?? ledgers[0]?.id;
  // The ledger the dialog starts on is read before it opens, so "Already
  // saved" is there from the first moment, as it is on the ledger page.
  const funded = useFundedSavingsGoals(
    uid,
    openedAt === undefined ? (defaultLedgerId ?? "") : ledgerId,
  );
  // The posted transactions, as the replay that funds the goal counts them.
  const { available, records, posted: transactions } = funded;

  const freeMoney = useMemo(
    () =>
      openedAt === undefined || available === undefined
        ? undefined
        : budgetOpeningFreeMoney(records, transactions, openedAt),
    [openedAt, available, records, transactions],
  );

  const openDialog =
    defaultLedgerId === undefined
      ? undefined
      : () => {
          setLedgerId(defaultLedgerId);
          setOpenedAt(new Date());
        };

  const selectedLedger = ledgers.find((ledger) => ledger.id === ledgerId);
  const dialogProps: NewSavingsGoalDialogProps = {
    freeMoney,
    ledger:
      selectedLedger === undefined
        ? undefined
        : { cashCap: selectedLedger.cashCap, name: selectedLedger.name },
    // With one ledger there is nothing to pick: the goal goes in it.
    ledgerPicker:
      ledgers.length > 1
        ? {
            ledgerId,
            ledgers: ledgers.map(({ cashCap, id, name }) => ({
              cashCap,
              id,
              name,
            })),
            onLedgerChange: setLedgerId,
          }
        : undefined,
    open: openedAt !== undefined,
    onOpenChange: (open) => {
      if (!open) setOpenedAt(undefined);
    },
    onSubmit: (name, targetAmount, openingAmount) =>
      createNewGoal(uid, ledgerId, name, targetAmount, openingAmount),
  };

  return { dialogProps, openDialog };
}
