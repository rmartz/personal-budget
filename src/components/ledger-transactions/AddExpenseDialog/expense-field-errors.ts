import { ADD_EXPENSE_DIALOG_COPY as COPY } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog.copy";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface ExpenseFields {
  amount: string;
  date: string;
  description: string;
}

/** Each field's validation error as entered, undefined when it is valid. */
export function expenseFieldErrors({
  amount,
  date,
  description,
}: ExpenseFields): Record<keyof ExpenseFields, string | undefined> {
  const parsed = parseFloat(amount);
  return {
    amount:
      amount.trim().length === 0
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.amountLabel })
        : isNaN(parsed) || parsed <= 0
          ? COPY.amountInvalidError
          : undefined,
    date:
      date.trim().length === 0
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.dateLabel })
        : undefined,
    description:
      description.trim().length === 0
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.descriptionLabel })
        : undefined,
  };
}
