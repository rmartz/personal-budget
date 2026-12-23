"use client";

import { useId, useState } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { EDIT_TRADE_DIALOG_COPY as COPY } from "@/components/investments/EditTradeDialog/EditTradeDialog.copy";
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
import { Select } from "@/components/ui/select";
import { isCalendarDay } from "@/lib/calendar-day";
import type {
  InvestmentTrade,
  InvestmentTradeKind,
} from "@/lib/firebase/schema/investment-trades";
import { isValidTradeAmount } from "@/lib/investment-trades/new-trade";

/** What the dialog can change on a trade. */
export type TradeCorrection = Pick<InvestmentTrade, "amount" | "date" | "kind">;

export interface EditTradeDialogProps {
  holdingName: string;
  onClose: () => void;
  onSubmit: (correction: TradeCorrection) => Promise<unknown>;
  trade: InvestmentTrade;
}

/** Corrects a recorded trade's day, direction or amount (#1080). */
export function EditTradeDialog({
  holdingName,
  onClose,
  onSubmit,
  trade,
}: EditTradeDialogProps) {
  const [date, setDate] = useState(trade.date);
  const [kind, setKind] = useState<InvestmentTradeKind>(trade.kind);
  const [amount, setAmount] = useState<number | undefined>(trade.amount);
  const [dateError, setDateError] = useState<string>();
  const [amountError, setAmountError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const baseId = useId();

  async function handleSubmit() {
    if (isSubmitting) return;
    const nextDateError = isCalendarDay(date)
      ? undefined
      : COPY.dateRequiredError;
    const nextAmountError =
      amount !== undefined && isValidTradeAmount(amount)
        ? undefined
        : COPY.amountRequiredError;
    setDateError(nextDateError);
    setAmountError(nextAmountError);
    setSubmitError(undefined);
    if (
      nextDateError !== undefined ||
      nextAmountError !== undefined ||
      amount === undefined
    ) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onSubmit({ amount, date, kind });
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
              <FieldLabel htmlFor={`${baseId}-kind`}>
                {COPY.kindLabel}
              </FieldLabel>
              <Select
                id={`${baseId}-kind`}
                value={kind}
                disabled={isSubmitting}
                onChange={(e) => {
                  setKind(e.target.value === "sell" ? "sell" : "buy");
                }}
              >
                <option value="buy">{COPY.kindBuy}</option>
                <option value="sell">{COPY.kindSell}</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={`${baseId}-amount`}>
                {COPY.amountLabel}
              </FieldLabel>
              <CurrencyInput
                id={`${baseId}-amount`}
                amount={amount}
                nonNegative
                disabled={isSubmitting}
                aria-invalid={amountError !== undefined}
                aria-describedby={
                  amountError === undefined
                    ? undefined
                    : `${baseId}-amount-error`
                }
                onAmountChange={setAmount}
              />
              {amountError !== undefined && (
                <p
                  id={`${baseId}-amount-error`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {amountError}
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
