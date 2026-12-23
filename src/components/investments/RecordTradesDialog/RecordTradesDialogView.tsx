"use client";

import { X } from "lucide-react";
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
import { formatCurrency } from "@/lib/formatters";
import type { TradeRow } from "@/lib/investment-trades/new-trade";

/** A row as the dialog shows it: the holding's trade and its name. */
export interface TradeRowView extends TradeRow {
  holdingName: string;
}

export interface RecordTradesDialogViewProps {
  /** The holdings without a row yet, which the user can add. */
  addableHoldings: { id: string; name: string }[];
  date: string;
  dateError?: string;
  /** The rows started from this month's recommendation. */
  isPrefilled?: boolean;
  isSubmitting?: boolean;
  /** What the rows buy and sell in all, both positive (`rowTotals`). */
  totals: { bought: number; sold: number };
  onAddHolding: (holdingId: string) => void;
  onAmountChange: (holdingId: string, amount: number | undefined) => void;
  onClose: () => void;
  onDateChange: (date: string) => void;
  onKindChange: (holdingId: string, kind: InvestmentTradeKind) => void;
  onRemoveRow: (holdingId: string) => void;
  onSubmit: () => void;
  /** This month's recommended trade, signed; absent when there is none. */
  recommendedAmount?: number;
  rows: TradeRowView[];
  /** Saving failed, or no row had an amount. */
  submitError?: string;
}

export function RecordTradesDialogView({
  addableHoldings,
  date,
  dateError,
  isPrefilled = false,
  isSubmitting = false,
  onAddHolding,
  onAmountChange,
  onClose,
  onDateChange,
  onKindChange,
  onRemoveRow,
  onSubmit,
  recommendedAmount,
  rows,
  submitError,
  totals,
}: RecordTradesDialogViewProps) {
  // Every figure is shown positive, the words giving the direction. Buys and
  // sales together show each apart, then the net they come to.
  const isMixed = totals.bought > 0 && totals.sold > 0;
  const net = Math.round((totals.bought - totals.sold) * 100) / 100;
  const total = isMixed
    ? net > 0
      ? COPY.netBuy({ amount: formatCurrency(net) })
      : net < 0
        ? COPY.netSell({ amount: formatCurrency(-net) })
        : COPY.netNone
    : totals.bought > 0
      ? COPY.totalBought({ amount: formatCurrency(totals.bought) })
      : totals.sold > 0
        ? COPY.totalSold({ amount: formatCurrency(totals.sold) })
        : COPY.totalNone;
  const recommended =
    recommendedAmount === undefined || recommendedAmount === 0
      ? undefined
      : recommendedAmount > 0
        ? COPY.recommendedBuy({ amount: formatCurrency(recommendedAmount) })
        : COPY.recommendedSell({ amount: formatCurrency(-recommendedAmount) });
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
                  className="grid grid-cols-[1fr_auto_8rem_auto] items-center gap-2"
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
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={COPY.removeLabel({ holding: holdingName })}
                    disabled={isSubmitting}
                    onClick={() => {
                      onRemoveRow(holdingId);
                    }}
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
            {/* Hidden once every holding has a row: nothing is left to add. */}
            {addableHoldings.length > 0 && (
              <Select
                aria-label={COPY.addHoldingLabel}
                value=""
                disabled={isSubmitting}
                onChange={(e) => {
                  if (e.target.value !== "") onAddHolding(e.target.value);
                }}
              >
                <option value="" disabled>
                  {COPY.addHoldingPlaceholder}
                </option>
                {addableHoldings.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
            <div
              aria-live="polite"
              className="flex flex-col gap-0.5 border-t pt-2 text-sm"
            >
              {isMixed && (
                <>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {COPY.mixedBought({
                      amount: formatCurrency(totals.bought),
                    })}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {COPY.mixedSold({ amount: formatCurrency(totals.sold) })}
                  </span>
                </>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-medium whitespace-nowrap tabular-nums">
                  {total}
                </span>
                {recommended !== undefined && (
                  <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {recommended}
                  </span>
                )}
              </div>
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
