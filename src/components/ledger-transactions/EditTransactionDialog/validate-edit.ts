import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import { isCalendarDay } from "@/lib/calendar-day";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

interface EditFieldsInput {
  date: string;
  amount: string;
  description: string;
  /** What a blank description saves as; without it one is required. */
  defaultDescription: string | undefined;
  /** Why the date can't change near a move out (#991), when it can't. */
  lockDateError: string | undefined;
}

export interface EditFieldErrors {
  dateError?: string;
  amountError?: string;
  descriptionError?: string;
}

/** The edit dialog's errors for its date, amount and description. */
export function editFieldErrors({
  date,
  amount,
  description,
  defaultDescription,
  lockDateError,
}: EditFieldsInput): EditFieldErrors {
  const parsedAmount = parseFloat(amount);
  const dateError =
    date.trim().length === 0
      ? FORM_ERRORS_COPY.requiredField({
          field: EDIT_TRANSACTION_DIALOG_COPY.dateLabel,
        })
      : !isCalendarDay(date)
        ? EDIT_TRANSACTION_DIALOG_COPY.dateInvalidError
        : lockDateError;
  const amountError =
    amount.trim().length === 0
      ? FORM_ERRORS_COPY.requiredField({
          field: EDIT_TRANSACTION_DIALOG_COPY.amountLabel,
        })
      : isNaN(parsedAmount) || parsedAmount <= 0
        ? EDIT_TRANSACTION_DIALOG_COPY.amountInvalidError
        : undefined;
  const descriptionError =
    description.trim().length === 0 && defaultDescription === undefined
      ? FORM_ERRORS_COPY.requiredField({
          field: EDIT_TRANSACTION_DIALOG_COPY.descriptionLabel,
        })
      : undefined;
  return {
    ...(dateError !== undefined ? { dateError } : {}),
    ...(amountError !== undefined ? { amountError } : {}),
    ...(descriptionError !== undefined ? { descriptionError } : {}),
  };
}
