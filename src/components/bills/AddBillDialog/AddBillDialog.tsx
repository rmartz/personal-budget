"use client";

import { useState } from "react";

import { BillDialog } from "@/components/bills/BillDialog";
import { useBillActions } from "@/hooks/use-bills";
import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";
import { useOpeningFreeMoney } from "@/hooks/use-opening-free-money";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface AddBillDialogProps {
  /** For "Paid from"; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  /** The Ledgers it can go on; one that is alone starts chosen. */
  ledgers: { id: string; name: string }[];
  onClose: () => void;
  /** When the dialog opened, which its free money stands for. */
  openedAt: Date;
  uid: string;
}

/**
 * Adds a Bill away from a Ledger's page (#1291, design section 6), so it asks
 * which Ledger it goes on. Mount it while it is open: "Already set aside"
 * defaults from the free money of the Ledger chosen, as on the Ledger's page,
 * and stays blank until one is. A Bill can't move to another Ledger, so with
 * several none is assumed.
 */
export function AddBillDialog({
  accounts,
  cards,
  ledgers,
  onClose,
  openedAt,
  uid,
}: AddBillDialogProps) {
  const [chosenId, setChosenId] = useState<string | undefined>(undefined);
  const ledgerId =
    chosenId ?? (ledgers.length === 1 ? ledgers[0]?.id : undefined);
  const { available, posted, records } = useFundedSavingsGoals(
    uid,
    ledgerId ?? "",
  );
  const freeMoney = useOpeningFreeMoney(openedAt, {
    available,
    posted,
    records,
  });
  const { addBill } = useBillActions(uid);

  return (
    <BillDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      accounts={accounts}
      cards={cards}
      freeMoney={ledgerId === undefined ? undefined : freeMoney}
      ledgerChoice={{ ledgerId, ledgers, onLedgerIdChange: setChosenId }}
      onSubmit={async (input) => {
        // The form asks for a Ledger before it submits.
        if (ledgerId !== undefined) await addBill(ledgerId, input);
      }}
    />
  );
}
