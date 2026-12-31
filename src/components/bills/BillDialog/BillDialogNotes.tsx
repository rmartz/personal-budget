"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { fundingText } from "@/components/bills/funding-text";
import { NoteSlot } from "@/components/note-slot/NoteSlot";

export interface BillDialogNotesProps {
  /** What the Bill collects a month; undefined until the form says. */
  hint: Parameters<typeof fundingText>[0] | undefined;
  mayNeedLess?: boolean;
  /** How many edited payments a new schedule replaces; undefined for none. */
  replans: Parameters<typeof COPY.replansPayments>[0]["edited"] | undefined;
  submitError: string | undefined;
}

/** What the Bill dialog says about saving the form as it stands. */
export function BillDialogNotes({
  hint,
  mayNeedLess = false,
  replans,
  submitError,
}: BillDialogNotesProps) {
  return (
    <NoteSlot>
      {hint !== undefined && (
        <p role="status" className="text-xs text-muted-foreground">
          {fundingText(hint)}
        </p>
      )}
      {mayNeedLess && (
        <p role="status" className="text-xs text-muted-foreground">
          {COPY.needsLessNote}
        </p>
      )}
      {replans !== undefined && (
        <p role="status" className="text-xs text-muted-foreground">
          {COPY.replansPayments({ edited: replans })}
        </p>
      )}
      {submitError !== undefined && (
        <p role="alert" className="text-xs text-destructive">
          {submitError}
        </p>
      )}
    </NoteSlot>
  );
}
