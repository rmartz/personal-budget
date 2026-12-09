"use client";

import { Button } from "@/components/ui/button";

import { RECONCILE_SAVE_BAR_VIEW_COPY as COPY } from "./ReconcileSaveBarView.copy";

export interface ReconcileSaveBarViewProps {
  /**
   * Saving now would change what is stored: the entries or result differ from
   * the saved month, or a never-saved month has values entered.
   */
  hasUnsavedChanges?: boolean;
  /** Every value is entered, so a save includes the result. */
  isComplete?: boolean;
  isSaving?: boolean;
  onSave: () => void;
  saveFailed?: boolean;
  /** When the month was last saved; absent if it never was. */
  savedAt?: Date;
}

export const savedAtFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function ReconcileSaveBarView({
  hasUnsavedChanges = false,
  isComplete = false,
  isSaving = false,
  onSave,
  saveFailed = false,
  savedAt,
}: ReconcileSaveBarViewProps) {
  const status = isSaving
    ? COPY.saving
    : hasUnsavedChanges
      ? COPY.unsavedChanges
      : savedAt !== undefined
        ? COPY.saved(savedAtFormat.format(savedAt))
        : COPY.notSaved;

  return (
    <div className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <p role="status" className="text-sm font-medium">
          {status}
        </p>
        {!isComplete && (
          <p className="text-sm text-muted-foreground">{COPY.incompleteNote}</p>
        )}
        {saveFailed && !isSaving && (
          <p role="alert" className="text-sm text-destructive">
            {COPY.saveError}
          </p>
        )}
      </div>
      <Button
        type="button"
        disabled={isSaving || !hasUnsavedChanges}
        onClick={onSave}
      >
        {COPY.save}
      </Button>
    </div>
  );
}
