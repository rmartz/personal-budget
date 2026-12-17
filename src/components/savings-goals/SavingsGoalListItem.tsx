"use client";

import { ChevronDown, ChevronUp, MoreHorizontal } from "lucide-react";
import { useState } from "react";

import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import {
  SAVINGS_GOAL_LIST_COPY,
  SAVINGS_GOAL_LIST_ITEM_COPY,
} from "@/components/savings-goals/copy";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuItem,
  DropdownMenuPopup,
  DropdownMenuPortal,
  DropdownMenuPositioner,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress, isTargetAboveCashCap } from "@/lib/goal-progress";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export interface SavingsGoalListItemViewProps {
  /** The ledger's cash cap: a target above it shows a warning. */
  cashCap?: number;
  goal: FundedSavingsGoal;
  deleteDialogOpen: boolean;
  dropdownOpen?: boolean;
  isFirst: boolean;
  isLast: boolean;
  prevGoalId: string | undefined;
  nextGoalId: string | undefined;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onDeleteMenuClick: () => void;
  onDeleteConfirm: () => void;
  onEdit: (
    id: string,
    data: { name: string; targetAmount: number },
  ) => Promise<void>;
  onReorder: (goalId: string, swapWithId: string) => Promise<void>;
}

export function SavingsGoalListItemView({
  cashCap,
  goal,
  deleteDialogOpen,
  dropdownOpen,
  isFirst,
  isLast,
  prevGoalId,
  nextGoalId,
  onDeleteDialogOpenChange,
  onDeleteMenuClick,
  onDeleteConfirm,
  onEdit,
  onReorder,
}: SavingsGoalListItemViewProps) {
  const { coveredAmount, isFullyFunded: isFunded } = computeGoalProgress(goal);
  const progressPercent = isFunded
    ? 100
    : goal.targetAmount > 0
      ? Math.min(99, Math.floor((coveredAmount / goal.targetAmount) * 100))
      : 0;
  const progressLabel = isFunded
    ? SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel
    : `${progressPercent.toString()}%`;

  return (
    <tr className="border-b last:border-b-0">
      {/* The # column shows only in a wide card: row order already shows
          priority, and the ledger page's goals column is narrow (#826). */}
      <td className="hidden px-3 py-3 @xl:px-4 text-center font-mono text-sm text-muted-foreground @xl:table-cell">
        {goal.priority}
      </td>
      <td className="px-3 py-3 @xl:px-4 font-medium">{goal.name}</td>
      <td className="px-3 py-3 @xl:px-4 text-right font-mono text-sm">
        <span className="inline-flex items-center justify-end gap-1">
          {isTargetAboveCashCap(goal.targetAmount, cashCap) && (
            <GoalCashCapWarning cashCap={cashCap} />
          )}
          {currencyFormatter.format(goal.targetAmount)}
        </span>
      </td>
      <td className="px-3 py-3 @xl:px-4 text-right font-mono text-sm">
        {currencyFormatter.format(coveredAmount)}
      </td>
      <td className="px-3 py-3 @xl:px-4">
        <div className="flex items-center gap-2">
          <Bar value={Math.min(progressPercent, 100)} className="max-w-24" />
          <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">
            {progressLabel}
          </span>
        </div>
      </td>
      {/* Pinned to the right edge of the scrolling goals table (#826). */}
      <td className="sticky right-0 bg-card shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)] px-3 py-3 @xl:px-4">
        <div className="flex items-center gap-1">
          <EditSavingsGoalDialog goal={goal} onSave={onEdit} />
          <DropdownMenuRoot open={dropdownOpen}>
            <DropdownMenuTrigger
              aria-label={SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel}
              className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuPortal>
              <DropdownMenuPositioner align="end">
                <DropdownMenuPopup>
                  {/* Reordering lives in the menu so the pinned actions
                      column stays narrow (#826). The ends keep the items,
                      disabled, so the menu's shape doesn't change. */}
                  <DropdownMenuItem
                    aria-label={`${SAVINGS_GOAL_LIST_COPY.moveUpButton} ${goal.name}`}
                    className="gap-2"
                    disabled={isFirst || prevGoalId === undefined}
                    onClick={() => {
                      if (prevGoalId !== undefined) {
                        void onReorder(goal.id, prevGoalId);
                      }
                    }}
                  >
                    <ChevronUp aria-hidden="true" className="size-4" />
                    {SAVINGS_GOAL_LIST_COPY.moveUpButton}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    aria-label={`${SAVINGS_GOAL_LIST_COPY.moveDownButton} ${goal.name}`}
                    className="gap-2"
                    disabled={isLast || nextGoalId === undefined}
                    onClick={() => {
                      if (nextGoalId !== undefined) {
                        void onReorder(goal.id, nextGoalId);
                      }
                    }}
                  >
                    <ChevronDown aria-hidden="true" className="size-4" />
                    {SAVINGS_GOAL_LIST_COPY.moveDownButton}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive hover:bg-destructive/10 data-[highlighted]:bg-destructive/10"
                    onClick={onDeleteMenuClick}
                  >
                    {SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel}
                  </DropdownMenuItem>
                </DropdownMenuPopup>
              </DropdownMenuPositioner>
            </DropdownMenuPortal>
          </DropdownMenuRoot>
          <AlertDialogRoot
            open={deleteDialogOpen}
            onOpenChange={onDeleteDialogOpenChange}
          >
            <AlertDialogPortal>
              <AlertDialogBackdrop />
              <AlertDialogPopup>
                <AlertDialogTitle>
                  {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmTitle}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmDescription}
                </AlertDialogDescription>
                <div className="mt-6 flex justify-end gap-3">
                  <AlertDialogClose>
                    {SAVINGS_GOAL_LIST_ITEM_COPY.deleteCancelButton}
                  </AlertDialogClose>
                  <Button variant="destructive" onClick={onDeleteConfirm}>
                    {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmButton}
                  </Button>
                </div>
              </AlertDialogPopup>
            </AlertDialogPortal>
          </AlertDialogRoot>
        </div>
      </td>
    </tr>
  );
}

interface SavingsGoalListItemProps {
  cashCap?: number;
  goal: FundedSavingsGoal;
  isFirst: boolean;
  isLast: boolean;
  prevGoalId: string | undefined;
  nextGoalId: string | undefined;
  onDelete: (id: string) => void;
  onEdit: (
    id: string,
    data: { name: string; targetAmount: number },
  ) => Promise<void>;
  onReorder: (goalId: string, swapWithId: string) => Promise<void>;
}

export function SavingsGoalListItem({
  cashCap,
  goal,
  isFirst,
  isLast,
  prevGoalId,
  nextGoalId,
  onDelete,
  onEdit,
  onReorder,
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
      cashCap={cashCap}
      goal={goal}
      deleteDialogOpen={deleteDialogOpen}
      isFirst={isFirst}
      isLast={isLast}
      prevGoalId={prevGoalId}
      nextGoalId={nextGoalId}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onDeleteMenuClick={handleDeleteMenuClick}
      onDeleteConfirm={handleDeleteConfirm}
      onEdit={onEdit}
      onReorder={onReorder}
    />
  );
}
