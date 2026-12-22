"use client";

import { useState } from "react";

import { INVESTMENT_MOVE_DIALOG_COPY as COPY } from "@/components/ledgers/InvestmentMoveDialog/InvestmentMoveDialog.copy";
import { InvestmentMoveDialogView } from "@/components/ledgers/InvestmentMoveDialog/InvestmentMoveDialogView";
import {
  type CalendarDay,
  isCalendarDay,
  todayCalendarDay,
} from "@/lib/calendar-day";
import { formatCurrency } from "@/lib/formatters";
import {
  type InvestmentMoveDirection,
  investmentMoveProblem,
  type NewInvestmentMove,
} from "@/lib/ledgers/investment-move";

export interface InvestmentMoveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (move: NewInvestmentMove) => Promise<void>;
  isSubmitting: boolean;
  /**
   * What there is to move `direction` on `date` (`investmentMoveLimit`), or
   * undefined while the ledger's transactions aren't read.
   */
  limitFor: (
    date: CalendarDay,
    direction: InvestmentMoveDirection,
  ) => number | undefined;
}

/**
 * Moves money between a ledger's cash and its investments (#1137): the split
 * changes, the total doesn't. The amount is checked against what the source
 * holds on the chosen date.
 */
export function InvestmentMoveDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  limitFor,
}: InvestmentMoveDialogProps) {
  const [direction, setDirection] =
    useState<InvestmentMoveDirection>("toInvestments");
  const [date, setDate] = useState(todayCalendarDay);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const limit = isCalendarDay(date) ? limitFor(date, direction) : undefined;

  const handleClose = () => {
    setDirection("toInvestments");
    setDate(todayCalendarDay());
    setAmount("");
    setDescription("");
    setDateError(undefined);
    setAmountError(undefined);
    setSubmitError(undefined);
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError(undefined);
    if (!isCalendarDay(date)) {
      setDateError(COPY.dateRequiredError);
      return;
    }
    if (amount.trim().length === 0) {
      setAmountError(COPY.amountRequiredError);
      return;
    }
    const parsedAmount = parseFloat(amount);
    const problem = investmentMoveProblem(
      isNaN(parsedAmount) ? 0 : parsedAmount,
      limit ?? Infinity,
    );
    if (problem !== undefined) {
      setAmountError(
        problem === "tooMuch"
          ? COPY.amountTooMuchError(formatCurrency(limit ?? 0))
          : COPY.amountInvalidError,
      );
      return;
    }
    try {
      await onSubmit({
        amount: parsedAmount,
        date,
        description:
          description.trim() ||
          (direction === "toCash"
            ? COPY.defaultDescriptionToCash
            : COPY.defaultDescriptionToInvestments),
        direction,
      });
      handleClose();
    } catch {
      setSubmitError(COPY.submitError);
    }
  };

  return (
    <InvestmentMoveDialogView
      open={open}
      onClose={handleClose}
      isSubmitting={isSubmitting}
      direction={direction}
      onDirectionChange={(value) => {
        setDirection(value);
        setAmountError(undefined);
      }}
      date={date}
      onDateChange={(value) => {
        setDate(value);
        setDateError(undefined);
        setAmountError(undefined);
      }}
      amount={amount}
      onAmountChange={(value) => {
        setAmount(value);
        setAmountError(undefined);
      }}
      description={description}
      onDescriptionChange={setDescription}
      available={limit === undefined ? undefined : formatCurrency(limit)}
      dateError={dateError}
      amountError={amountError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
    />
  );
}
