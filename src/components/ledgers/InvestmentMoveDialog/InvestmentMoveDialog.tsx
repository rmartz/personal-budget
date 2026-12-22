"use client";

import { useState } from "react";

import { INVESTMENT_MOVE_DIALOG_COPY as COPY } from "@/components/ledgers/InvestmentMoveDialog/InvestmentMoveDialog.copy";
import { InvestmentMoveDialogView } from "@/components/ledgers/InvestmentMoveDialog/InvestmentMoveDialogView";
import {
  type CalendarDay,
  isCalendarDay,
  todayCalendarDay,
} from "@/lib/calendar-day";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { formatCurrency } from "@/lib/formatters";
import {
  type InvestmentMoveDirection,
  isMoreThanAvailable,
  isValidInvestmentMoveAmount,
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
  /**
   * The saved move being edited (#1154), which fills the fields; undefined to
   * add a new one. Its `limitFor` should leave this move out.
   */
  initialMove?: NewInvestmentMove | undefined;
}

/**
 * Moves money between a ledger's cash and its investments (#1137): the split
 * changes, the total doesn't. Once the amount field has been left, an amount
 * above what is available on the chosen date shows a warning, which doesn't
 * stop it being saved: the balance it takes below zero shows as negative.
 * Given `initialMove`, it edits that move instead (#1154).
 */
export function InvestmentMoveDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  limitFor,
  initialMove,
}: InvestmentMoveDialogProps) {
  const isEditing = initialMove !== undefined;
  // A move saved with its direction's default description starts blank, so
  // the default follows the direction if that changes.
  const initialDescription =
    initialMove === undefined ||
    initialMove.description === COPY.defaultDescriptionToCash ||
    initialMove.description === COPY.defaultDescriptionToInvestments
      ? ""
      : initialMove.description;
  const [direction, setDirection] = useState<InvestmentMoveDirection>(
    initialMove?.direction ?? "toInvestments",
  );
  const [date, setDate] = useState(initialMove?.date ?? todayCalendarDay());
  const [amount, setAmount] = useState(
    initialMove === undefined ? "" : initialMove.amount.toFixed(2),
  );
  const [description, setDescription] = useState(initialDescription);
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  // A saved move's amount counts as entered, so changing only its date or
  // direction still warns when it's more than is available.
  const [amountLeft, setAmountLeft] = useState(isEditing);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const limit = isCalendarDay(date) ? limitFor(date, direction) : undefined;
  const parsedAmount = parseFloat(amount);
  const overAvailable =
    amountLeft &&
    limit !== undefined &&
    isValidInvestmentMoveAmount(parsedAmount) &&
    isMoreThanAvailable(parsedAmount, limit);
  const amountWarning = !overAvailable
    ? undefined
    : (direction === "toCash"
        ? COPY.amountOverAvailableToCash
        : COPY.amountOverAvailableToInvestments)({
        available: formatCurrency(limit),
      });

  const handleClose = () => {
    setDirection(initialMove?.direction ?? "toInvestments");
    setDate(initialMove?.date ?? todayCalendarDay());
    setAmount(initialMove === undefined ? "" : initialMove.amount.toFixed(2));
    setDescription(initialDescription);
    setDateError(undefined);
    setAmountError(undefined);
    setAmountLeft(isEditing);
    setSubmitError(undefined);
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError(undefined);
    if (!isCalendarDay(date)) {
      setDateError(FORM_ERRORS_COPY.requiredField({ field: COPY.dateLabel }));
      return;
    }
    if (amount.trim().length === 0) {
      setAmountError(
        FORM_ERRORS_COPY.requiredField({ field: COPY.amountLabel }),
      );
      return;
    }
    if (!isValidInvestmentMoveAmount(parsedAmount)) {
      setAmountError(COPY.amountInvalidError);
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
      setSubmitError(isEditing ? COPY.editSubmitError : COPY.submitError);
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
      amountWarning={amountWarning}
      onAmountBlur={() => {
        setAmountLeft(true);
      }}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      isEditing={isEditing}
    />
  );
}
