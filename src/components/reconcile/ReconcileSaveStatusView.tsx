"use client";

import { RECONCILE_SAVE_STATUS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileSaveStatusView.copy";
import { Button } from "@/components/ui/button";
import { dateTimeFormatter } from "@/lib/formatters";
import type { SaveStatus } from "@/lib/reconciliation/input-draft-store";

export interface ReconcileSaveStatusViewProps {
  onRetry: () => void;
  status: SaveStatus;
  /** When an input of the month was last saved; absent if none has been. */
  updatedAt?: Date;
}

/**
 * The quiet line under the inputs: how the latest edits are saving, and when
 * the month's inputs were last updated.
 */
export function ReconcileSaveStatusView({
  onRetry,
  status,
  updatedAt,
}: ReconcileSaveStatusViewProps) {
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-y-1 text-sm text-muted-foreground">
      {/* Spaced by margin, not gap, so the live region takes no room while empty. */}
      <p role="status" className="not-empty:mr-3">
        {status === "saving"
          ? COPY.saving
          : status === "saved"
            ? COPY.saved
            : undefined}
      </p>
      {status === "failed" && (
        <p
          role="alert"
          className="mr-3 flex items-center gap-2 text-destructive"
        >
          {COPY.saveFailed}
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {COPY.retry}
          </Button>
        </p>
      )}
      <p>
        {updatedAt === undefined
          ? COPY.notEntered
          : COPY.lastUpdated(dateTimeFormatter.format(updatedAt))}
      </p>
    </div>
  );
}
