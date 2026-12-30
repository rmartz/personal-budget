"use client";

import { useRef } from "react";

import { RECONCILE_BALANCE_INPUTS_COPY as COPY } from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceInputsView.copy";
import { Button } from "@/components/ui/button";
import { type CalendarDay, formatCalendarDayNoYear } from "@/lib/dates";

export interface ReconcileBalanceEntryViewProps {
  /** The day the balance was entered; absent when it isn't known. */
  enteredOn?: CalendarDay;
  /** The account has a balance for the month. */
  hasBalance: boolean;
  id: string;
  name: string;
  /** Enters the balance again as it is, as today's. */
  onReenter: () => void;
  today: CalendarDay;
}

/**
 * When an account's balance was entered, which decides the Bills it has
 * already paid (#1352), and a button that says it is still right today.
 * A blank balance has a line too, so entering one moves nothing.
 */
export function ReconcileBalanceEntryView({
  enteredOn,
  hasBalance,
  id,
  name,
  onReenter,
  today,
}: ReconcileBalanceEntryViewProps) {
  const lineRef = useRef<HTMLParagraphElement>(null);
  const isToday = enteredOn !== undefined && enteredOn >= today;

  return (
    <p
      ref={lineRef}
      tabIndex={-1}
      className="flex flex-wrap items-center gap-x-2 outline-none"
    >
      <span id={id}>
        {!hasBalance && COPY.notEntered}
        {hasBalance && isToday && COPY.enteredToday}
        {hasBalance &&
          !isToday &&
          enteredOn !== undefined &&
          COPY.enteredOn({ day: formatCalendarDayNoYear(enteredOn) })}
      </span>
      {hasBalance && !isToday && (
        <Button
          type="button"
          variant="link"
          size="xs"
          aria-label={COPY.stillCorrectAriaLabel({ name })}
          className="h-auto px-0"
          onClick={() => {
            // The button goes once the balance is today's, so focus stays on
            // its line rather than falling back to the page.
            lineRef.current?.focus();
            onReenter();
          }}
        >
          {COPY.stillCorrectButton}
        </Button>
      )}
    </p>
  );
}
