"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { defaultSecondDay } from "@/lib/bills/bill-repeat";
import { BILL_REPEATS, type BillRepeat } from "@/lib/bills/bill-repeat";
import { isCalendarDay } from "@/lib/dates";

export interface BillScheduleFieldsProps {
  idPrefix: string;
  repeat: BillRepeat;
  firstDue: string;
  secondDay: string;
  firstDueError: string | undefined;
  secondDayError: string | undefined;
  onRepeatChange: (repeat: BillRepeat) => void;
  onFirstDueChange: (firstDue: string) => void;
  onSecondDayChange: (secondDay: string) => void;
  /** Said under the fields, such as what a new schedule replaces. */
  note?: string;
}

/**
 * A Bill's schedule (#1291, design section 3): how often it repeats, the
 * day it is first due, and, twice a month, its second day of the month.
 */
export function BillScheduleFields({
  idPrefix,
  repeat,
  firstDue,
  secondDay,
  firstDueError,
  secondDayError,
  onRepeatChange,
  onFirstDueChange,
  onSecondDayChange,
  note,
}: BillScheduleFieldsProps) {
  const repeatId = `${idPrefix}-repeat`;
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
        label={COPY.firstDueLabel}
        type="date"
        value={firstDue}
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
      {note !== undefined && (
        <p role="status" className="text-xs text-muted-foreground">
          {note}
        </p>
      )}
    </>
  );
}
