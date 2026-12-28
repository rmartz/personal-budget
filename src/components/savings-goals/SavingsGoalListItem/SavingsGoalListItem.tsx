"use client";

import { useState } from "react";

import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import type { RowDrag } from "@/components/savings-goals/row-drag";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem/SavingsGoalListItemView";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalOwnEta } from "@/lib/goal-own-eta";

interface SavingsGoalListItemProps {
  /** When it is expected to be funded (`ledgerGoalEtas`, #1067). */
  eta?: GoalOwnEta;
  goal: FundedGoal;
  ledger?: CashCapLedger;
  rank: number;
  drag?: RowDrag;
  /** Whether a swipe has revealed its actions, kept by its list. */
  swipe: SwipeOpenRowProps;
  onDelete: (id: string) => void;
  onEdit: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  /** Deleting removes it as if it never existed (#849). */
  removedOutright?: boolean;
}

/** A goal's row, holding its delete dialog's open state. */
export function SavingsGoalListItem({
  eta,
  goal,
  ledger,
  rank,
  drag,
  swipe,
  onDelete,
  onEdit,
  onLoadAlreadySaved,
  removedOutright = false,
}: SavingsGoalListItemProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  function handleDeleteMenuClick() {
    setDeleteDialogOpen(true);
  }

  function handleDeleteConfirm() {
    setDeleteDialogOpen(false);
    onDelete(goal.id);
  }

  return (
    <SavingsGoalListItemView
      eta={eta}
      goal={goal}
      ledger={ledger}
      rank={rank}
      drag={drag}
      swipe={swipe}
      deleteDialogOpen={deleteDialogOpen}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onDeleteMenuClick={handleDeleteMenuClick}
      onDeleteConfirm={handleDeleteConfirm}
      onEdit={onEdit}
      onLoadAlreadySaved={onLoadAlreadySaved}
      removedOutright={removedOutright}
    />
  );
}
