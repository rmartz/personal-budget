import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EXPENSE_FIXED_FIELD_COPY } from "@/components/expenses/ExpenseFixedField.copy";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField";
import { CreateExpenseDialog } from "@/components/reconcile/CreateExpenseDialog";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

const accounts = [
  {
    id: "checking",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
];
const cards = [{ id: "rewards", name: "Rewards Card" }];

describe("CreateExpenseDialog — container integration", () => {
  it.each([
    ["", { kind: "everyday" }],
    ["account:checking", { accountId: "checking", kind: "account" }],
    ["card:rewards", { cardId: "rewards", kind: "card" }],
  ])(
    "submits the entered expense with the Paid from choice %j",
    async (choice, paidFrom) => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);

      render(
        <CreateExpenseDialog
          accounts={accounts}
          cards={cards}
          open={true}
          onOpenChange={vi.fn()}
          onSubmit={onSubmit}
        />,
      );

      fireEvent.change(
        screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
        { target: { value: "Electric bill" } },
      );
      fireEvent.change(
        screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
        {
          target: { value: choice },
        },
      );
      fireEvent.change(
        screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
        { target: { value: "120" } },
      );
      fireEvent.click(
        screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton),
      );

      await vi.waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith({
          isFixed: true,
          name: "Electric bill",
          paidFrom,
          typicalAmount: 120,
        });
      });
    },
  );

  it("submits a varying expense when the box is cleared", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Electric bill" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "120" } },
    );
    fireEvent.click(screen.getByLabelText(EXPENSE_FIXED_FIELD_COPY.label));
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ isFixed: false }),
      );
    });
  });

  it("turns the box back on after the dialog closes", () => {
    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    const box = screen.getByLabelText<HTMLInputElement>(
      EXPENSE_FIXED_FIELD_COPY.label,
    );
    fireEvent.click(box);
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.cancelButton));
    expect(box.checked).toBe(true);
  });

  it("shows name required error and does not call onSubmit when name is empty", () => {
    const onSubmit = vi.fn();

    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "100" } },
    );
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));

    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: CREATE_EXPENSE_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for the monthly amount when it is empty", () => {
    const onSubmit = vi.fn();

    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Electric bill" } },
    );
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));

    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: CREATE_EXPENSE_DIALOG_COPY.amountLabel,
        }),
      ),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows amount invalid error and does not call onSubmit when amount is zero", () => {
    const onSubmit = vi.fn();

    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Electric bill" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "0" } },
    );
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));

    expect(
      screen.getByText(CREATE_EXPENSE_DIALOG_COPY.amountInvalidError),
    ).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("calls onOpenChange with false after a successful submit", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();

    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Electric bill" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "120" } },
    );
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));

    await vi.waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("shows submit error and does not call onOpenChange when onSubmit rejects", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("network error"));
    const onOpenChange = vi.fn();

    render(
      <CreateExpenseDialog
        accounts={accounts}
        cards={cards}
        open={true}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Electric bill" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "120" } },
    );
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));

    await vi.waitFor(() => {
      expect(
        screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitError),
      ).toBeDefined();
    });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
