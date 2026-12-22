"use client";

import { useState } from "react";
import { toast } from "sonner";

import { BUDGET_LIST_ITEM_COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import { BudgetListItemView } from "@/components/budgets/BudgetListItem/BudgetListItemView";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { calendarDayMonth, todayCalendarDay } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import type { BudgetInput } from "@/services/budgets";

export interface BudgetListItemProps {
  budget: FundedBudget;
  ledger?: CashCapLedger;
  spentAmount: number;
  /** What it has spent this month (#1156). */
  spentThisMonthAmount: number;
  /** Deleting it removes it as if it never existed (#1068). */
  removedOutright?: boolean;
  prevId: string | undefined;
  nextId: string | undefined;
  onDelete: (id: string) => void;
  onEdit: (id: string, data: BudgetInput) => Promise<void>;
  onReorder: (id: string, swapWithId: string) => Promise<void>;
  reorderDisabled?: boolean;
}

/** A budget's row, holding its dialogs' open state (`BudgetListItemView`). */
export function BudgetListItem({
  budget,
  ledger,
  spentAmount,
  spentThisMonthAmount,
  removedOutright = false,
  prevId,
  nextId,
  onDelete,
  onEdit,
  onReorder,
  reorderDisabled = false,
}: BudgetListItemProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  async function handleReorder(id: string, swapWithId: string) {
    try {
      await onReorder(id, swapWithId);
    } catch {
      toast.error(BUDGET_LIST_ITEM_COPY.reorderFailedToast);
    }
  }

  return (
    <BudgetListItemView
      budget={budget}
      ledger={ledger}
      spentAmount={spentAmount}
      spentThisMonthAmount={spentThisMonthAmount}
      removedOutright={removedOutright}
      month={calendarDayMonth(todayCalendarDay())}
      prevId={prevId}
      nextId={nextId}
      deleteDialogOpen={deleteDialogOpen}
      editDialogOpen={editDialogOpen}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onEditDialogOpenChange={setEditDialogOpen}
      onDeleteConfirm={() => {
        setDeleteDialogOpen(false);
        onDelete(budget.id);
      }}
      onEdit={onEdit}
      onReorder={(id, swapWithId) => {
        void handleReorder(id, swapWithId);
      }}
      reorderDisabled={reorderDisabled}
    />
  );
}
