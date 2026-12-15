"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currencyFormatter } from "@/lib/formatters";

import { GOAL_PURCHASE_FORM_COPY } from "./copy";

export interface PurchaseFormData {
  amount: number;
  date: Date;
  description: string;
  isFinalPurchase: boolean;
}

export interface GoalPurchaseFormProps {
  /**
   * What is left of the goal's target to spend: the pre-filled amount, and
   * the amount at which the purchase is taken as the final one.
   */
  defaultAmount: number;
  ledgerName: string;
  onSubmit: (data: PurchaseFormData) => Promise<void> | void;
  /**
   * Leave the amount empty instead of pre-filling what is left. Used after a
   * purchase is recorded, so a second click cannot close the goal by accident.
   */
  startBlank?: boolean;
}

function localDateString(d: Date): string {
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function GoalPurchaseForm({
  defaultAmount,
  ledgerName,
  onSubmit,
  startBlank = false,
}: GoalPurchaseFormProps) {
  const [amountStr, setAmountStr] = useState(
    !startBlank && defaultAmount > 0 ? String(defaultAmount) : "",
  );
  const [dateStr, setDateStr] = useState(localDateString(new Date()));
  const [description, setDescription] = useState("");
  // Paying what is left of the goal closes it, unless the user says otherwise.
  const [finalPurchaseChoice, setFinalPurchaseChoice] = useState<
    boolean | undefined
  >();
  const [amountError, setAmountError] = useState<string | undefined>();
  const [dateError, setDateError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const isFinalPurchase =
    finalPurchaseChoice ??
    (defaultAmount > 0 && parseFloat(amountStr) >= defaultAmount);

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    let valid = true;

    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) {
      setAmountError(GOAL_PURCHASE_FORM_COPY.amountError);
      valid = false;
    } else {
      setAmountError(undefined);
    }

    const date = new Date(`${dateStr}T00:00:00`);
    if (!dateStr || isNaN(date.getTime())) {
      setDateError(GOAL_PURCHASE_FORM_COPY.dateError);
      valid = false;
    } else {
      setDateError(undefined);
    }

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        amount,
        date,
        description,
        isFinalPurchase,
      });
    } catch {
      setSubmitError(GOAL_PURCHASE_FORM_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="purchase-amount">
          {GOAL_PURCHASE_FORM_COPY.amountLabel}
        </Label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
            {GOAL_PURCHASE_FORM_COPY.amountPrefix}
          </span>
          <Input
            id="purchase-amount"
            type="number"
            min="0.01"
            step={0.01}
            value={amountStr}
            onChange={(e) => {
              setAmountStr(e.target.value);
              setAmountError(undefined);
            }}
            className="pl-6"
            aria-invalid={amountError !== undefined}
            aria-describedby={
              amountError !== undefined ? "purchase-amount-error" : undefined
            }
          />
        </div>
        {amountError !== undefined && (
          <p
            id="purchase-amount-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {amountError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="purchase-date">
          {GOAL_PURCHASE_FORM_COPY.dateLabel}
        </Label>
        <Input
          id="purchase-date"
          type="date"
          value={dateStr}
          onChange={(e) => {
            setDateStr(e.target.value);
            setDateError(undefined);
          }}
          aria-invalid={dateError !== undefined}
          aria-describedby={
            dateError !== undefined ? "purchase-date-error" : undefined
          }
        />
        {dateError !== undefined && (
          <p
            id="purchase-date-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {dateError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="purchase-note">
          {GOAL_PURCHASE_FORM_COPY.noteLabel}
        </Label>
        <textarea
          id="purchase-note"
          rows={3}
          placeholder={GOAL_PURCHASE_FORM_COPY.notePlaceholder}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
          }}
          className="flex w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <input
            id="purchase-final"
            type="checkbox"
            checked={isFinalPurchase}
            aria-describedby="purchase-final-hint"
            className="size-4 accent-primary"
            onChange={(e) => {
              setFinalPurchaseChoice(e.target.checked);
            }}
          />
          <Label htmlFor="purchase-final">
            {GOAL_PURCHASE_FORM_COPY.finalPurchaseLabel}
          </Label>
        </div>
        <p id="purchase-final-hint" className="text-xs text-muted-foreground">
          {isFinalPurchase
            ? GOAL_PURCHASE_FORM_COPY.finalPurchaseHint
            : GOAL_PURCHASE_FORM_COPY.partialPurchaseHint}
        </p>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
        <span>{GOAL_PURCHASE_FORM_COPY.expenseNote(ledgerName)}</span>
        <span className="font-mono font-medium text-foreground">
          {currencyFormatter.format(
            Number.isFinite(parseFloat(amountStr)) ? parseFloat(amountStr) : 0,
          )}
        </span>
      </div>

      {submitError !== undefined && (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      )}

      <div className="flex items-center justify-between">
        <Link
          href="/goals"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          {GOAL_PURCHASE_FORM_COPY.cancelButton}
        </Link>
        <Button type="submit" disabled={isSubmitting}>
          {isFinalPurchase
            ? GOAL_PURCHASE_FORM_COPY.submitFinalButton
            : GOAL_PURCHASE_FORM_COPY.submitButton}
        </Button>
      </div>
    </form>
  );
}
