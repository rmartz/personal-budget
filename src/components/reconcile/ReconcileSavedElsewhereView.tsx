"use client";

import { Button } from "@/components/ui/button";

import { RECONCILE_SAVED_ELSEWHERE_VIEW_COPY as COPY } from "./ReconcileSavedElsewhereView.copy";

export interface ReconcileSavedElsewhereViewProps {
  onKeepEntries: () => void;
  onUseSaved: () => void;
  /** When the other copy was saved, ready to show. */
  savedAt?: string;
}

/** Asks which values to keep when the month was saved elsewhere meanwhile. */
export function ReconcileSavedElsewhereView({
  onKeepEntries,
  onUseSaved,
  savedAt,
}: ReconcileSavedElsewhereViewProps) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-md border border-destructive p-3"
    >
      <div className="space-y-1 text-sm">
        <p className="font-medium">{COPY.heading}</p>
        <p className="text-muted-foreground">{COPY.hint}</p>
        {savedAt !== undefined && (
          <p className="text-muted-foreground">{COPY.savedAt(savedAt)}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onKeepEntries}>
          {COPY.actionKeepEntries}
        </Button>
        <Button type="button" variant="outline" onClick={onUseSaved}>
          {COPY.actionUseSaved}
        </Button>
      </div>
    </div>
  );
}
