import { describe, expect, it } from "vitest";

import { ADD_EXPENSE_DIALOG_COPY } from "@/components/ledger-transactions/AddExpenseDialog";
import { expenseFieldErrors } from "@/components/ledger-transactions/AddExpenseDialog/expense-field-errors";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const VALID = { amount: "12.5", date: "2026-12-10", description: "Lunch" };

describe("expenseFieldErrors", () => {
  it("finds no error in a complete expense", () => {
    expect(expenseFieldErrors(VALID)).toEqual({
      amount: undefined,
      date: undefined,
      description: undefined,
    });
  });

  it("requires an amount", () => {
    expect(expenseFieldErrors({ ...VALID, amount: " " }).amount).toBe(
      FORM_ERRORS_COPY.requiredField({
        field: ADD_EXPENSE_DIALOG_COPY.amountLabel,
      }),
    );
  });

  it("refuses an amount of zero", () => {
    expect(expenseFieldErrors({ ...VALID, amount: "0" }).amount).toBe(
      ADD_EXPENSE_DIALOG_COPY.amountInvalidError,
    );
  });

  it("requires a date", () => {
    expect(expenseFieldErrors({ ...VALID, date: "" }).date).toBe(
      FORM_ERRORS_COPY.requiredField({
        field: ADD_EXPENSE_DIALOG_COPY.dateLabel,
      }),
    );
  });

  it("requires a description", () => {
    expect(
      expenseFieldErrors({ ...VALID, description: "  " }).description,
    ).toBe(
      FORM_ERRORS_COPY.requiredField({
        field: ADD_EXPENSE_DIALOG_COPY.descriptionLabel,
      }),
    );
  });
});
