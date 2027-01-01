"use client";

import { BillDialog } from "@/components/bills/BillDialog";
import { billInputFrom, type NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { projectedFromAfterEdit } from "@/lib/bills/edit-projection";
import { todayCalendarDay } from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

export interface EditBillDialogProps {
  /** For "Paid from"; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  bill: FundedBudget;
  cards: CreditCard[] | undefined;
  facts: BillRowFacts;
  /** Deletes the Bill, once its confirmation is accepted. */
  onDelete: () => void;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: NewBillInput) => Promise<void>;
  open: boolean;
}

/** The Bill dialog, editing a stored Bill from its row facts. */
export function EditBillDialog({
  accounts,
  bill,
  cards,
  facts,
  onDelete,
  onOpenChange,
  onSubmit,
  open,
}: EditBillDialogProps) {
  return (
    <BillDialog
      open={open}
      onOpenChange={onOpenChange}
      bill={billInputFrom(bill)}
      projectedFrom={(edit) =>
        projectedFromAfterEdit(bill, facts, edit, todayCalendarDay())
      }
      editedUpcomingCount={facts.editedUpcomingCount}
      accounts={accounts}
      cards={cards}
      onDelete={onDelete}
      onSubmit={onSubmit}
    />
  );
}
