"use client";

import { useState } from "react";

import { BudgetListItemView } from "@/components/budgets/BudgetListItem/BudgetListItemView";
import type { RowDrag } from "@/components/savings-goals/row-drag";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";
import { calendarDayMonth, todayCalendarDay } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import type { BudgetInput } from "@/services/budgets";

export interface BudgetListItemProps {
  budget: FundedBudget;
  ledger?: CashCapLedger;
  /** Its place among the ledger's budgets, 1 the first (#1064). */
  rank: number;
  spentAmount: number;
  /** What it has spent this month (#1156). */
  spentThisMonthAmount: number;
  /** Deleting it removes it as if it never existed (#1068). */
  removedOutright?: boolean;
  drag?: RowDrag;
  /** Whether a swipe has revealed its actions, kept by its list. */
  swipe?: SwipeOpenRowProps;
  onDelete: (id: string) => void;
  onEdit: (id: string, data: BudgetInput) => Promise<void>;
}

/** A budget's row, holding its dialogs' open state (`BudgetListItemView`). */
export function BudgetListItem({
  budget,
  ledger,
  rank,
  spentAmount,
  spentThisMonthAmount,
  removedOutright = false,
  drag,
  swipe,
  onDelete,
  onEdit,
}: BudgetListItemProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  return (
    <BudgetListItemView
      budget={budget}
      ledger={ledger}
      spentAmount={spentAmount}
      spentThisMonthAmount={spentThisMonthAmount}
      removedOutright={removedOutright}
      month={calendarDayMonth(todayCalendarDay())}
      rank={rank}
      drag={drag}
      swipe={swipe}
      deleteDialogOpen={deleteDialogOpen}
      editDialogOpen={editDialogOpen}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onEditDialogOpenChange={setEditDialogOpen}
      onDeleteConfirm={() => {
        setDeleteDialogOpen(false);
        onDelete(budget.id);
      }}
      onEdit={onEdit}
    />
  );
}
