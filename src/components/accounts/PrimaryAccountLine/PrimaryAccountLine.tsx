"use client";

import { useState } from "react";

import { PRIMARY_ACCOUNT_LINE_COPY as COPY } from "@/components/accounts/PrimaryAccountLine/PrimaryAccountLine.copy";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";
import { Button } from "@/components/ui/button";

export interface PrimaryAccountLineProps {
  accountName: string;
  /** Reconcile picked it from this month's targets; not pinned. */
  inferred: boolean;
  /** Opens the dialog to choose another Primary account. */
  onChange: () => void;
  /** Saves the Primary account; undefined lets Reconcile pick. */
  onPrimaryAccountChange: (accountId: string | undefined) => Promise<void>;
  /** The account this line is on. */
  accountId: string;
  /**
   * Shows Dynamic, Pin or Unpin and Change, which only mean something with
   * two or more Everyday Accounts to choose from.
   */
  showsControls?: boolean;
}

/**
 * The line under the Primary account on Accounts (#1212): its badge and, with
 * `showsControls`, whether Reconcile picked it, and Pin or Unpin and Change.
 * The badge shows even with one Everyday Account, so the concept is the same
 * from the start; only the controls arrive with a second one.
 */
export function PrimaryAccountLine({
  accountId,
  accountName,
  inferred,
  onChange,
  onPrimaryAccountChange,
  showsControls = false,
}: PrimaryAccountLineProps) {
  const [saveFailed, setSaveFailed] = useState(false);

  async function save(id: string | undefined): Promise<void> {
    setSaveFailed(false);
    try {
      await onPrimaryAccountChange(id);
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-primary/40 px-2 py-0.5 text-xs font-medium text-primary">
          <InfoTooltip label={COPY.primaryHint}>{COPY.primary}</InfoTooltip>
        </span>
        {showsControls && (
          <>
            {inferred && (
              <span className="text-xs text-muted-foreground">
                <InfoTooltip label={COPY.dynamicHint}>
                  {COPY.dynamic}
                </InfoTooltip>
              </span>
            )}
            <Button
              type="button"
              variant="link"
              size="xs"
              aria-label={
                inferred
                  ? COPY.pinAriaLabel({ name: accountName })
                  : COPY.unpinAriaLabel
              }
              onClick={() => {
                void save(inferred ? accountId : undefined);
              }}
            >
              {inferred ? COPY.pinButton : COPY.unpinButton}
            </Button>
            <Button
              type="button"
              variant="link"
              size="xs"
              aria-label={COPY.changeAriaLabel}
              onClick={onChange}
            >
              {COPY.changeButton}
            </Button>
          </>
        )}
      </div>
      {saveFailed && (
        <p role="alert" className="text-xs text-destructive">
          {COPY.saveFailed}
        </p>
      )}
    </div>
  );
}
