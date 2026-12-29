"use client";

import { useState } from "react";

import type { BillDialogProps } from "@/components/bills/BillDialog";
import type { LedgerDetailBills } from "@/components/ledger-detail/ledger-budgets-list";
import { useCreditCards } from "@/hooks/use-credit-cards";
import {
  type OpeningFreeMoneyInput,
  useOpeningFreeMoney,
} from "@/hooks/use-opening-free-money";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { createBill, updateBill } from "@/services/bills";

/**
 * A Ledger page's Bills (#1291): its Add bill dialog, and what its Bill rows
 * edit with. The dialog's "Already set aside" defaults from the Ledger's
 * free money when it opened, as a new Budget's opening does.
 */
export function useLedgerBills(
  uid: string,
  ledgerId: string,
  freeMoneyInput: OpeningFreeMoneyInput,
): { addDialog: BillDialogProps; bills: LedgerDetailBills } {
  const { loadedCards } = useCreditCards(uid);
  const { loadedAccounts } = useReconciliationAccounts(uid);
  const [openedAt, setOpenedAt] = useState<Date | undefined>(undefined);
  const freeMoney = useOpeningFreeMoney(openedAt, freeMoneyInput);

  return {
    addDialog: {
      accounts: loadedAccounts,
      cards: loadedCards,
      freeMoney,
      open: openedAt !== undefined,
      onOpenChange: (open) => {
        if (!open) setOpenedAt(undefined);
      },
      onSubmit: (input) => createBill(uid, ledgerId, input),
    },
    bills: {
      accounts: loadedAccounts,
      cards: loadedCards,
      onAdd: () => {
        setOpenedAt(new Date());
      },
      onEdit: (id, input) => updateBill(uid, ledgerId, id, input),
    },
  };
}
