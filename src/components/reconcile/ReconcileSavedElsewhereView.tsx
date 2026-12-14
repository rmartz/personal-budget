"use client";

import { Button } from "@/components/ui/button";
import { currencyFormatter, dateTimeFormatter } from "@/lib/formatters";

import type { EditedValue } from "./edited-values";
import { RECONCILE_SAVED_ELSEWHERE_VIEW_COPY as COPY } from "./ReconcileSavedElsewhereView.copy";

export interface ReconcileSavedElsewhereViewProps {
  /** The user's changes that differ from the saved values. */
  changes: EditedValue[];
  onKeepEdits: () => void;
  onUseSaved: () => void;
  /** When the other copy was saved. */
  savedAt?: Date;
}

function formatAmount(amount: number | undefined): string {
  return amount === undefined ? COPY.blank : currencyFormatter.format(amount);
}

/**
 * Asks which values to keep when the month was saved elsewhere meanwhile. Stays
 * in view while scrolling, since the inputs are locked until the user chooses.
 */
export function ReconcileSavedElsewhereView({
  changes,
  onKeepEdits,
  onUseSaved,
  savedAt,
}: ReconcileSavedElsewhereViewProps) {
  return (
    <div
      role="alert"
      className="sticky top-4 z-10 max-h-[75dvh] space-y-3 overflow-y-auto rounded-md border border-destructive bg-background p-3"
    >
      <div className="space-y-1 text-sm">
        <p className="font-medium">{COPY.heading}</p>
        <p className="text-muted-foreground">{COPY.hint}</p>
        {savedAt !== undefined && (
          <p className="text-muted-foreground">
            {COPY.savedAt(dateTimeFormatter.format(savedAt))}
          </p>
        )}
      </div>
      <div className="space-y-1 text-sm">
        <p className="font-medium">{COPY.changesHeading}</p>
        <ul className="list-disc pl-5">
          {changes.map(({ entered, id, label, saved }) => (
            <li key={id}>
              {COPY.valueChange(
                label,
                formatAmount(entered),
                formatAmount(saved),
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onKeepEdits}>
          {COPY.actionKeepEdits}
        </Button>
        <Button type="button" variant="outline" onClick={onUseSaved}>
          {COPY.actionUseSaved}
        </Button>
      </div>
    </div>
  );
}
