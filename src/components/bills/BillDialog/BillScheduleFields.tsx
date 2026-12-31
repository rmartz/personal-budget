"use client";

import type { ReactNode } from "react";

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
  firstDue: string;
  secondDay: string;
  secondDayError: string | undefined;
  onRepeatChange: (repeat: BillRepeat) => void;
  onSecondDayChange: (secondDay: string) => void;
  /** "Next due", unless it is under Advanced. */
  children?: ReactNode;
}

/**
 * A Bill's schedule (#1291, design section 3): how often it repeats, the
 * day it is next due, and, twice a month, its second day of the month. A
 * monthly Bill's "Next due" is under Advanced instead (#1349).
 */
export function BillScheduleFields({
  idPrefix,
  repeat,
  firstDue,
  secondDay,
  secondDayError,
  onRepeatChange,
  onSecondDayChange,
  children,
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
      {children}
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
