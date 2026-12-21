"use client";

import { LEDGER_LIST_ITEM_COPY } from "@/components/ledgers/copy";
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

export interface DeleteLedgerDialogProps {
  /** Deleting the user's only ledger gives them a new, empty one. */
  isOnlyLedger?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

/** Asks the user to confirm deleting a ledger from the list. */
export function DeleteLedgerDialog({
  isOnlyLedger = false,
  open,
  onOpenChange,
  onConfirm,
}: DeleteLedgerDialogProps) {
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>
            {LEDGER_LIST_ITEM_COPY.deleteConfirmTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {LEDGER_LIST_ITEM_COPY.deleteConfirmDescription}
            {isOnlyLedger && ` ${LEDGER_LIST_ITEM_COPY.deleteOnlyLedgerNote}`}
          </AlertDialogDescription>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialogClose>
              {LEDGER_LIST_ITEM_COPY.deleteCancelButton}
            </AlertDialogClose>
            <Button variant="destructive" onClick={onConfirm}>
              {LEDGER_LIST_ITEM_COPY.deleteConfirmButton}
            </Button>
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  );
}
