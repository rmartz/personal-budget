"use client";

import type { MonthEndDueDay } from "@/components/bills/BillDialog/bill-form-schedule";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { type CalendarDay, formatCalendarDayNoYear } from "@/lib/dates";

export interface BillNextDueFieldProps {
  idPrefix: string;
  firstDue: string;
  /** The day an empty `firstDue` stands for; without one, a day is required. */
  defaultFirstDue: CalendarDay | undefined;
  /** What saving does to the Bill's day of the month, when a shorter month moved `firstDue`. */
  monthEndDay: MonthEndDueDay | undefined;
  error: string | undefined;
  onFirstDueChange: (firstDue: string) => void;
}

/** The id of the "Next due" field. */
export const nextDueFieldId = (idPrefix: string) => `${idPrefix}-next-due`;

/** The day a Bill is next due (#1291), and what its form does with it. */
export function BillNextDueField({
  idPrefix,
  firstDue,
  defaultFirstDue,
  monthEndDay,
  error,
  onFirstDueChange,
}: BillNextDueFieldProps) {
  const dueNoteId = `${idPrefix}-next-due-note`;
  const dueNote =
    monthEndDay !== undefined
      ? monthEndDay.kind === "kept"
        ? COPY.monthEndKept(monthEndDay)
        : COPY.monthEndMoved(monthEndDay)
      : defaultFirstDue !== undefined &&
          firstDue === "" &&
          // A half-typed day is refused, not replaced.
          error === undefined
        ? COPY.nextDueDefault({ day: formatCalendarDayNoYear(defaultFirstDue) })
        : undefined;
  return (
    <GoalFormField
      id={nextDueFieldId(idPrefix)}
      label={COPY.nextDueLabel}
      optional={defaultFirstDue !== undefined}
      type="date"
      placeholder={COPY.dueDatePlaceholder}
      value={firstDue}
      aria-describedby={dueNote === undefined ? undefined : dueNoteId}
      note={
        dueNote !== undefined && (
          <p id={dueNoteId} className="text-xs text-muted-foreground">
            {dueNote}
          </p>
        )
      }
      error={error}
      onValueChange={onFirstDueChange}
    />
  );
}
