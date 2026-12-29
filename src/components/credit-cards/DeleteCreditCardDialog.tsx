"use client";

import { DELETE_CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/DeleteCreditCardDialog.copy";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";

export interface DeleteCreditCardDialogProps {
  cardName: string;
  /**
   * Names of the Bills charged to the card; undefined while they aren't
   * known, when the dialog warns about them in general.
   */
  chargedBillNames: string[] | undefined;
  deleteError: string | undefined;
  isDeleting: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function DeleteCreditCardDialog({
  cardName,
  chargedBillNames,
  deleteError,
  isDeleting,
  onConfirm,
  onOpenChange,
  open,
}: DeleteCreditCardDialogProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>{COPY.title}</DialogTitle>
          <div className="mt-3 space-y-2 text-sm text-muted-foreground">
            <p>{COPY.message(cardName)}</p>
            {chargedBillNames === undefined && <p>{COPY.billsUnavailable}</p>}
            {chargedBillNames !== undefined && chargedBillNames.length > 0 && (
              <>
                <p>{COPY.chargedBills({ count: chargedBillNames.length })}</p>
                <ul className="list-disc pl-5">
                  {chargedBillNames.map((name, index) => (
                    <li key={`${String(index)}-${name}`}>{name}</li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {deleteError !== undefined && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {deleteError}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => {
                onOpenChange(false);
              }}
            >
              {COPY.cancelButton}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={onConfirm}
            >
              {isDeleting ? COPY.deletingButton : COPY.confirmButton}
            </Button>
          </div>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
