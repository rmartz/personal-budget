"use client";

import { CheckIcon, CircleAlertIcon, LoaderCircleIcon } from "lucide-react";

import { RECONCILE_FIELD_SAVE_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";

export interface ReconcileFieldSaveViewProps {
  /** For the input's `aria-describedby`, so it reads out how it saved. */
  id: string;
  /** How the field's latest edit is saving; absent when it has none. */
  save?: FieldSave;
}

/**
 * The mark beside one input: a spinner while its edit saves, "Saved" for a
 * moment once stored, or an error mark if it couldn't be. It keeps its width
 * when empty, so the input never shifts. It is not a live region: the status
 * under Inputs announces a save, and a failure's toast announces that.
 */
export function ReconcileFieldSaveView({
  id,
  save,
}: ReconcileFieldSaveViewProps) {
  return (
    <span
      id={id}
      className="flex w-14 shrink-0 items-center text-xs text-muted-foreground"
    >
      {save?.state === "saving" && (
        <LoaderCircleIcon
          role="img"
          aria-label={COPY.saving}
          className="size-4 motion-safe:animate-spin"
        />
      )}
      {save?.state === "saved" && (
        // Keyed by edit, so each save starts its fade afresh.
        <span
          key={save.edit}
          className="flex animate-save-fade items-center gap-1"
        >
          <CheckIcon aria-hidden="true" className="size-3.5" />
          {COPY.saved}
        </span>
      )}
      {save?.state === "failed" && (
        <CircleAlertIcon
          role="img"
          aria-label={COPY.failed}
          className="size-4 text-destructive"
        />
      )}
    </span>
  );
}
