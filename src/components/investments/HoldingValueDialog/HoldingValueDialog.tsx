"use client";

import { useId, useState } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { HOLDING_VALUE_DIALOG_COPY as COPY } from "@/components/investments/HoldingValueDialog/HoldingValueDialog.copy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface HoldingValueDialogProps {
  holdingName: string;
  onClose: () => void;
  /** Saves the holding's value on the day. */
  onSubmit: (date: CalendarDay, value: number) => Promise<unknown>;
  /** The user's today: the day the dialog starts on, and the latest allowed. */
  today: CalendarDay;
}

/**
 * Records what a holding was worth on a day (#1080), kept as history. Mount
 * it to open it.
 */
export function HoldingValueDialog({
  holdingName,
  onClose,
  onSubmit,
  today,
}: HoldingValueDialogProps) {
  const [date, setDate] = useState<string>(today);
  const [value, setValue] = useState<number>();
  const [dateError, setDateError] = useState<string>();
  const [valueError, setValueError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const baseId = useId();

  async function handleSubmit() {
    if (isSubmitting) return;
    const nextDateError = !isCalendarDay(date)
      ? COPY.dateRequiredError
      : date > today
        ? COPY.futureDateError
        : undefined;
    const nextValueError =
      value === undefined
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.valueLabel })
        : undefined;
    setDateError(nextDateError);
    setValueError(nextValueError);
    setSubmitError(undefined);
    if (nextDateError !== undefined || value === undefined) return;
    setIsSubmitting(true);
    try {
      await onSubmit(date, value);
      onClose();
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && !isSubmitting) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{COPY.title}</DialogTitle>
          <DialogDescription>
            {COPY.description({ holding: holdingName })}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={`${baseId}-date`}>
                {COPY.dateLabel}
              </FieldLabel>
              <Input
                id={`${baseId}-date`}
                type="date"
                max={today}
                value={date}
                disabled={isSubmitting}
                aria-invalid={dateError !== undefined}
                aria-describedby={
                  dateError === undefined ? undefined : `${baseId}-date-error`
                }
                onChange={(e) => {
                  setDate(e.target.value);
                }}
              />
              {dateError !== undefined && (
                <p
                  id={`${baseId}-date-error`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {dateError}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={`${baseId}-value`}>
                {COPY.valueLabel}
              </FieldLabel>
              <CurrencyInput
                id={`${baseId}-value`}
                amount={value}
                nonNegative
                disabled={isSubmitting}
                aria-invalid={valueError !== undefined}
                aria-describedby={
                  valueError === undefined ? undefined : `${baseId}-value-error`
                }
                onAmountChange={setValue}
              />
              {valueError !== undefined && (
                <p
                  id={`${baseId}-value-error`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {valueError}
                </p>
              )}
            </div>
          </div>
          {submitError !== undefined && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {submitError}
            </p>
          )}
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              {COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? COPY.savingButton : COPY.saveButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
