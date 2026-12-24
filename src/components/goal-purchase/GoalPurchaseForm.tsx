"use client";

import Link from "next/link";
import { useState } from "react";

import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { PurchaseAmountField } from "@/components/goal-purchase/PurchaseAmountField";
import { PurchaseDetailsFields } from "@/components/goal-purchase/PurchaseDetailsFields";
import { goalsHref } from "@/components/goals/goals-href";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type CalendarDay,
  isCalendarDay,
  todayCalendarDay,
} from "@/lib/calendar-day";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { currencyFormatter } from "@/lib/formatters";
import type { SpendLedger } from "@/lib/ledgers/spend-outcome";

export interface PurchaseFormData {
  amount: number;
  date: CalendarDay;
  description: string;
  notes: string;
}

export interface GoalPurchaseFormProps {
  /**
   * What is left of the goal's target to spend: the pre-filled amount. The
   * field follows it until the user types an amount of their own.
   */
  defaultAmount: number;
  /**
   * The ledger it is spent from, to say what a purchase does past its cash;
   * undefined while it isn't read whole.
   */
  ledgerSpend: SpendLedger | undefined;
  ledgerName: string;
  /**
   * Records the purchase. `closesGoal` is set by "Record and close goal",
   * which closes the goal on it; "Record" leaves the goal open.
   */
  onSubmit: (
    data: PurchaseFormData,
    closesGoal: boolean,
  ) => Promise<void> | void;
  /**
   * Leave the amount empty instead of pre-filling what is left. Used after a
   * purchase is recorded, so a second click cannot record it again.
   */
  startBlank?: boolean;
}

export function GoalPurchaseForm({
  defaultAmount,
  ledgerSpend,
  ledgerName,
  onSubmit,
  startBlank = false,
}: GoalPurchaseFormProps) {
  // `undefined` until the user types: the field then follows `defaultAmount`,
  // which changes as the goal's target or purchases do. A blank start counts
  // as typed, so it stays blank.
  const [typedAmount, setTypedAmount] = useState(startBlank ? "" : undefined);
  const amountStr =
    typedAmount ?? (defaultAmount > 0 ? String(defaultAmount) : "");
  const [dateStr, setDateStr] = useState(todayCalendarDay);
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [amountError, setAmountError] = useState<string | undefined>();
  const [dateError, setDateError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  async function handleSubmit(closesGoal = false) {
    if (isSubmitting) return;
    setSubmitError(undefined);
    let valid = true;

    const amount = parseFloat(amountStr);
    if (amountStr.trim() === "") {
      setAmountError(
        FORM_ERRORS_COPY.requiredField({
          field: GOAL_PURCHASE_FORM_COPY.amountLabel,
        }),
      );
      valid = false;
    } else if (isNaN(amount) || amount <= 0) {
      setAmountError(GOAL_PURCHASE_FORM_COPY.amountError);
      valid = false;
    } else {
      setAmountError(undefined);
    }

    if (dateStr.trim() === "") {
      setDateError(
        FORM_ERRORS_COPY.requiredField({
          field: GOAL_PURCHASE_FORM_COPY.dateLabel,
        }),
      );
      valid = false;
    } else if (!isCalendarDay(dateStr)) {
      setDateError(GOAL_PURCHASE_FORM_COPY.dateError);
      valid = false;
    } else {
      setDateError(undefined);
    }

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          amount,
          date: dateStr,
          description,
          notes,
        },
        closesGoal,
      );
    } catch {
      setSubmitError(GOAL_PURCHASE_FORM_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{GOAL_PURCHASE_FORM_COPY.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit(false);
          }}
        >
          <PurchaseAmountField
            date={dateStr}
            ledger={ledgerSpend}
            error={amountError}
            onChange={(value) => {
              setTypedAmount(value);
              setAmountError(undefined);
            }}
            value={amountStr}
          />

          <PurchaseDetailsFields
            date={dateStr}
            dateError={dateError}
            description={description}
            notes={notes}
            onDateChange={(date) => {
              setDateStr(date);
              setDateError(undefined);
            }}
            onDescriptionChange={setDescription}
            onNotesChange={setNotes}
          />

          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            <span>{GOAL_PURCHASE_FORM_COPY.expenseNote(ledgerName)}</span>
            <span className="font-mono font-medium text-foreground">
              {currencyFormatter.format(
                Number.isFinite(parseFloat(amountStr))
                  ? parseFloat(amountStr)
                  : 0,
              )}
            </span>
          </div>

          <NoteSlot>
            {submitError !== undefined && (
              <p role="alert" className="text-sm text-destructive">
                {submitError}
              </p>
            )}
          </NoteSlot>

          <div className="flex items-center justify-between">
            <Link
              href={goalsHref()}
              className="text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              {GOAL_PURCHASE_FORM_COPY.cancelButton}
            </Link>
            <div className="flex flex-wrap justify-end gap-2">
              {/* Like GitHub's "Close with comment": always offered, also
                  for the last of several purchases. Enter records only. */}
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  void handleSubmit(true);
                }}
              >
                {GOAL_PURCHASE_FORM_COPY.submitClosingButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {GOAL_PURCHASE_FORM_COPY.submitButton}
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
