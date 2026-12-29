"use client";

import { BILL_LIST_ITEM_COPY as COPY } from "@/components/bills/BillListItem/BillListItem.copy";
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

export interface BillDeleteDialogProps {
  open: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

/** The confirmation before a Bill row's Delete. */
export function BillDeleteDialog({
  open,
  onConfirm,
  onOpenChange,
}: BillDeleteDialogProps) {
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>{COPY.deleteConfirmTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {COPY.deleteConfirmDescription}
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
