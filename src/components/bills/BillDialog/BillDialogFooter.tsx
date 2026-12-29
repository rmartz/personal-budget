"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

export interface BillDialogFooterProps {
  isEdit: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
}

/** The Bill dialog's Cancel and its Create bill or Save. */
export function BillDialogFooter({
  isEdit,
  isSubmitting,
  onCancel,
}: BillDialogFooterProps) {
  return (
    <DialogFooter className="mt-2">
      <Button
        type="button"
        variant="outline"
        disabled={isSubmitting}
        onClick={onCancel}
      >
        {COPY.cancelButton}
      </Button>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting
          ? COPY.savingButton
          : isEdit
            ? COPY.saveButton
            : COPY.createButton}
      </Button>
    </DialogFooter>
  );
}
