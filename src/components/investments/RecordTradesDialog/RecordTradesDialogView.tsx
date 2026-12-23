"use client";

import { useId } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { RECORD_TRADES_DIALOG_COPY as COPY } from "@/components/investments/RecordTradesDialog/RecordTradesDialog.copy";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { InvestmentTradeKind } from "@/lib/firebase/schema/investment-trades";
import type { TradeRow } from "@/lib/investment-trades/new-trade";

/** A row as the dialog shows it: the holding's trade and its name. */
export interface TradeRowView extends TradeRow {
  holdingName: string;
}

export interface RecordTradesDialogViewProps {
  date: string;
  dateError?: string;
  /** The rows started from this month's recommendation. */
  isPrefilled?: boolean;
  isSubmitting?: boolean;
  onAmountChange: (holdingId: string, amount: number | undefined) => void;
  onClose: () => void;
  onDateChange: (date: string) => void;
  onKindChange: (holdingId: string, kind: InvestmentTradeKind) => void;
  onSubmit: () => void;
  rows: TradeRowView[];
  /** Saving failed, or no row had an amount. */
  submitError?: string;
}

export function RecordTradesDialogView({
  date,
  dateError,
  isPrefilled = false,
  isSubmitting = false,
  onAmountChange,
  onClose,
  onDateChange,
  onKindChange,
  onSubmit,
  rows,
  submitError,
}: RecordTradesDialogViewProps) {
  const baseId = useId();
  const dateId = `${baseId}-date`;
  const dateErrorId = `${baseId}-date-error`;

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
            {isPrefilled ? COPY.prefilledHint : COPY.hint}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={dateId}>{COPY.dateLabel}</Label>
              <Input
                id={dateId}
                type="date"
                value={date}
                disabled={isSubmitting}
                aria-invalid={dateError !== undefined}
                aria-describedby={dateError ? dateErrorId : undefined}
                onChange={(e) => {
                  onDateChange(e.target.value);
                }}
              />
              {dateError !== undefined && (
                <p
                  id={dateErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {dateError}
                </p>
              )}
            </div>
            <ul className="flex flex-col gap-3">
              {rows.map(({ amount, holdingId, holdingName, kind }) => (
                <li
                  key={holdingId}
                  className="grid grid-cols-[1fr_auto_8rem] items-center gap-2"
                >
                  <span className="truncate text-sm font-medium">
                    {holdingName}
                  </span>
                  <Select
                    aria-label={COPY.kindLabel({ holding: holdingName })}
                    value={kind}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      onKindChange(
                        holdingId,
                        e.target.value === "sell" ? "sell" : "buy",
                      );
                    }}
                  >
                    <option value="buy">{COPY.kindBuy}</option>
                    <option value="sell">{COPY.kindSell}</option>
                  </Select>
                  <CurrencyInput
                    aria-label={COPY.amountLabel({ holding: holdingName })}
                    amount={amount}
                    emptyIsZero
                    nonNegative
                    disabled={isSubmitting}
                    onAmountChange={(next) => {
                      onAmountChange(holdingId, next);
                    }}
                  />
                </li>
              ))}
            </ul>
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
