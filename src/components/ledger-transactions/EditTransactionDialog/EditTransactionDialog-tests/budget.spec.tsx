import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";

afterEach(cleanup);

const budgets = [
  {
    id: "food",
    name: "Eating Out",
    kind: "budget" as const,
    createdAt: "2026-01-01",
  },
];

function renderDialog(
  props: { budgets?: typeof budgets; initialBudgetId?: string } = {},
) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate="2026-03-09"
      initialAmount={40}
      initialDescription="Lunch"
      {...props}
    />,
  );
  return onSubmit;
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("EditTransactionDialog — budget", () => {
  it("leaves the budget alone when it offers no budgets", async () => {
    const onSubmit = renderDialog();
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.not.objectContaining({ budgetId: expect.anything() }),
      );
    });
  });

  it("starts from the budget the expense was spent from", () => {
    renderDialog({ budgets, initialBudgetId: "food" });
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        optionalLabelText(COPY.budgetLabel),
      ).value,
    ).toBe("food");
  });

  it("takes the expense off its budget as null", async () => {
    const onSubmit = renderDialog({ budgets, initialBudgetId: "food" });
    fireEvent.change(
      screen.getByLabelText(optionalLabelText(COPY.budgetLabel)),
      {
        target: { value: "" },
      },
    );
    save();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ budgetId: null }),
      );
    });
  });
});
