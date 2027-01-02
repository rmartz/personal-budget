"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

export interface BillDialogFooterProps {
  isEdit: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
  /** Asks to delete the Bill being edited; absent when adding one. */
  onDelete?: () => void;
}

/**
 * The Bill dialog's Cancel and its Create bill or Save, with Delete bill set
 * apart from them on an edit (the convention in #1091).
 */
export function BillDialogFooter({
  isEdit,
  isSubmitting,
  onCancel,
  onDelete,
}: BillDialogFooterProps) {
  return (
    <DialogFooter className="mt-2">
      {onDelete !== undefined && (
        <Button
          type="button"
          variant="destructive"
          className="mr-auto"
          disabled={isSubmitting}
          onClick={onDelete}
        >
          {COPY.deleteButton}
        </Button>
      )}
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
