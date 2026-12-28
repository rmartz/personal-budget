"use client";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { currencyFormatter } from "@/lib/formatters";

export interface GoalDeleteDialogProps {
  open: boolean;
  /** What it spent ahead of funding, which deleting leaves owed. */
  owedAmount: number;
  /** Deleting removes it as if it never existed (#849). */
  removedOutright: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

/** The confirmation before a goal row's Delete. */
export function GoalDeleteDialog({
  open,
  owedAmount,
  removedOutright,
  onConfirm,
  onOpenChange,
}: GoalDeleteDialogProps) {
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>
            {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {owedAmount > 0
              ? SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmOwed(
                  currencyFormatter.format(owedAmount),
                )
              : removedOutright
                ? SAVINGS_GOAL_LIST_ITEM_COPY.deleteNewDescription
                : SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmDescription}
          </AlertDialogDescription>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialogClose>
              {SAVINGS_GOAL_LIST_ITEM_COPY.deleteCancelButton}
            </AlertDialogClose>
            <Button variant="destructive" onClick={onConfirm}>
              {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmButton}
            </Button>
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  );
}
