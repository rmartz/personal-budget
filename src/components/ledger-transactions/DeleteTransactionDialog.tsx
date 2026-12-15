"use client";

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

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "./copy";

export interface DeleteTransactionDialogProps {
  /** The open goal the transaction was a purchase for, when there is one. */
  goalName?: string;
  /** Whether the transaction was a goal purchase, even for a closed goal. */
  isGoalPurchase?: boolean;
  open: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

/** Confirms deleting a transaction, naming its goal when it has one. */
export function DeleteTransactionDialog({
  goalName,
  isGoalPurchase = false,
  open,
  onConfirm,
  onOpenChange,
}: DeleteTransactionDialogProps) {
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>{COPY.deleteConfirmTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {!isGoalPurchase
              ? COPY.deleteConfirmDescription
              : goalName === undefined
                ? COPY.deleteClosedGoalPurchaseDescription
                : COPY.deleteGoalPurchaseDescription(goalName)}
          </AlertDialogDescription>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialogClose>{COPY.deleteCancelButton}</AlertDialogClose>
            <Button variant="destructive" onClick={onConfirm}>
              {COPY.deleteConfirmButton}
            </Button>
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  );
}
