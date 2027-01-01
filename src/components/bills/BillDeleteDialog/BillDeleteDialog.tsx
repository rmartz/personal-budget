"use client";

import { BILL_DELETE_DIALOG_COPY as COPY } from "@/components/bills/BillDeleteDialog/BillDeleteDialog.copy";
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

/** The confirmation before a Bill is deleted. */
export function BillDeleteDialog({
  open,
  onConfirm,
  onOpenChange,
}: BillDeleteDialogProps) {
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        {/* Also covers the Edit Bill dialog when it opens from there, which a
            nested backdrop doesn't by default. */}
        <AlertDialogBackdrop forceRender className="z-50" />
        <AlertDialogPopup>
          <AlertDialogTitle>{COPY.title}</AlertDialogTitle>
          <AlertDialogDescription>{COPY.description}</AlertDialogDescription>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialogClose>{COPY.cancelButton}</AlertDialogClose>
            <Button variant="destructive" onClick={onConfirm}>
              {COPY.confirmButton}
            </Button>
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  );
}
