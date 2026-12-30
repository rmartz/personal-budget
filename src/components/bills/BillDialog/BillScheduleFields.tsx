"use client";

import type { MonthEndDueDay } from "@/components/bills/BillDialog/bill-form-schedule";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  BILL_REPEATS,
  type BillRepeat,
  defaultSecondDay,
} from "@/lib/bills/bill-repeat";
import { isCalendarDay } from "@/lib/dates";

export interface BillScheduleFieldsProps {
  idPrefix: string;
  repeat: BillRepeat;
  /** An edit asks for the next due day, a new Bill for the first. */
  isEdit: boolean;
  firstDue: string;
  /** What saving does to the Bill's day of the month, when a shorter month moved `firstDue`. */
  monthEndDay: MonthEndDueDay | undefined;
  secondDay: string;
  firstDueError: string | undefined;
  secondDayError: string | undefined;
  onRepeatChange: (repeat: BillRepeat) => void;
  onFirstDueChange: (firstDue: string) => void;
  onSecondDayChange: (secondDay: string) => void;
}

/**
 * A Bill's schedule (#1291, design section 3): how often it repeats, the
 * day it is first due (next due, on an edit), and, twice a month, its second
 * day of the month.
 */
export function BillScheduleFields({
  idPrefix,
  repeat,
  isEdit,
  firstDue,
  monthEndDay,
  secondDay,
  firstDueError,
  secondDayError,
  onRepeatChange,
  onFirstDueChange,
  onSecondDayChange,
}: BillScheduleFieldsProps) {
  const repeatId = `${idPrefix}-repeat`;
  const monthEndNoteId = `${idPrefix}-month-end`;
  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={repeatId}>{COPY.repeatLabel}</Label>
        <Select
          id={repeatId}
          value={repeat}
          onChange={(e) => {
            const next = BILL_REPEATS.find((r) => r === e.target.value);
            if (next !== undefined) onRepeatChange(next);
          }}
        >
          {BILL_REPEATS.map((option) => (
            <option key={option} value={option}>
              {COPY.repeatOptions[option]}
            </option>
          ))}
        </Select>
      </div>
      <GoalFormField
        id={`${idPrefix}-first-due`}
        label={isEdit ? COPY.nextDueLabel : COPY.firstDueLabel}
        type="date"
        placeholder={COPY.dueDatePlaceholder}
        value={firstDue}
        aria-describedby={
          monthEndDay === undefined ? undefined : monthEndNoteId
        }
        note={
          monthEndDay !== undefined && (
            <p id={monthEndNoteId} className="text-xs text-muted-foreground">
              {monthEndDay.kind === "kept"
                ? COPY.monthEndKept(monthEndDay)
                : COPY.monthEndMoved(monthEndDay)}
            </p>
          )
        }
        error={firstDueError}
        onValueChange={onFirstDueChange}
      />
      {repeat === "twiceMonthly" && (
        <GoalFormField
          id={`${idPrefix}-second-day`}
          label={COPY.secondDayLabel}
          optional
          inputMode="numeric"
          value={secondDay}
          // What a blank second day saves: half a month after the first.
          placeholder={
            isCalendarDay(firstDue)
              ? String(defaultSecondDay(firstDue))
              : undefined
          }
          error={secondDayError}
          onValueChange={onSecondDayChange}
        />
      )}
    </>
  );
}
