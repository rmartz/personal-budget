"use client";

import { useState } from "react";

import { BillListItemView } from "@/components/bills/BillListItem/BillListItemView";
import type { RowDrag } from "@/components/savings-goals/row-drag";
import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";
import type { NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

export interface BillListItemProps {
  bill: FundedBudget;
  facts: BillRowFacts;
  /** The month its monthly hint starts from, as `YYYY-MM`. */
  hintMonth: string;
  /** Its place among the ledger's budgets, 1 the first (#1064). */
  rank: number;
  drag?: RowDrag;
  swipe: SwipeOpenRowProps;
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  onDelete: (id: string) => void;
  onEdit: (id: string, input: NewBillInput) => Promise<void>;
}

/** A Bill's row, holding its dialogs' open state (`BillListItemView`). */
export function BillListItem({ onDelete, ...props }: BillListItemProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  return (
    <BillListItemView
      {...props}
      deleteDialogOpen={deleteDialogOpen}
      editDialogOpen={editDialogOpen}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onEditDialogOpenChange={setEditDialogOpen}
      onDeleteConfirm={() => {
        setDeleteDialogOpen(false);
        onDelete(props.bill.id);
      }}
    />
  );
}
