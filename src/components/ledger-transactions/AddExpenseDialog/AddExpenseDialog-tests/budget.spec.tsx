import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  ADD_EXPENSE_DIALOG_COPY,
  AddExpenseDialog,
} from "@/components/ledger-transactions/AddExpenseDialog";

afterEach(cleanup);

const budgets = [
  {
    id: "food",
    name: "Eating Out",
    kind: "budget" as const,
    createdAt: "2026-01-01",
  },
];

function renderDialog(withBudgets: boolean) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <AddExpenseDialog
      open={true}
      onSubmit={onSubmit}
      onClose={vi.fn()}
      isSubmitting={false}
      budgets={withBudgets ? budgets : undefined}
    />,
  );
  return onSubmit;
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("AddExpenseDialog budget field", () => {
  it("offers no budget field to a ledger without budgets", () => {
    renderDialog(false);
    expect(
      screen.queryByLabelText(
        optionalLabelText(ADD_EXPENSE_DIALOG_COPY.budgetLabel),
      ),
    ).toBeNull();
  });

  it("names the budget the expense was spent from", async () => {
    const onSubmit = renderDialog(true);
    fill(ADD_EXPENSE_DIALOG_COPY.dateLabel, "2026-03-20");
    fill(ADD_EXPENSE_DIALOG_COPY.amountLabel, "12");
    fill(ADD_EXPENSE_DIALOG_COPY.descriptionLabel, "Lunch");
    fill(optionalLabelText(ADD_EXPENSE_DIALOG_COPY.budgetLabel), "food");
    fireEvent.click(
      screen.getByRole("button", {
        name: ADD_EXPENSE_DIALOG_COPY.submitButton,
      }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        date: "2026-03-20",
        amount: 12,
        description: "Lunch",
        budgetId: "food",
      });
    });
  });

  it("refuses spending dated before the budget began", () => {
    const onSubmit = renderDialog(true);
    fill(ADD_EXPENSE_DIALOG_COPY.dateLabel, "2025-12-31");
    fill(ADD_EXPENSE_DIALOG_COPY.amountLabel, "12");
    fill(ADD_EXPENSE_DIALOG_COPY.descriptionLabel, "Lunch");
    fill(optionalLabelText(ADD_EXPENSE_DIALOG_COPY.budgetLabel), "food");
    fireEvent.click(
      screen.getByRole("button", {
        name: ADD_EXPENSE_DIALOG_COPY.submitButton,
      }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
