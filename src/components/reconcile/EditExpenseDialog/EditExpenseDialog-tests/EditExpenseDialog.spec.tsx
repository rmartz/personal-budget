import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { EXPENSE_FIXED_FIELD_COPY } from "@/components/expenses/ExpenseFixedField.copy";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { EditExpenseDialog } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialog";
import { EDIT_EXPENSE_DIALOG_COPY } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialog.copy";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

afterEach(cleanup);

const cards = [{ id: "rewards", name: "Rewards Card" }];

function makeExpense(
  overrides: Partial<ReconciliationExpense> = {},
): ReconciliationExpense {
  return {
    id: "expense-1",
    name: "Electric bill",
    type: ReconciliationExpenseType.StatementBalance,
    typicalAmount: 120,
    ...overrides,
  };
}

function renderExpenseContainer(
  overrides: Partial<Parameters<typeof EditExpenseDialog>[0]> = {},
) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const onOpenChange = vi.fn();
  const props = {
    cards,
    cardAdder: { close: vi.fn(), create: vi.fn(), mustRetry: false },
    open: true,
    onOpenChange,
    expense: makeExpense(),
    onSubmit: onSave,
    ...overrides,
  };
  const result = render(<EditExpenseDialog {...props} />);
  return { ...result, onSave, onOpenChange };
}

describe("EditExpenseDialog — validation", () => {
  it("shows name required error and does not call onSubmit when name is empty", () => {
    const { onSave } = renderExpenseContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "" } },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText(EDIT_EXPENSE_DIALOG_COPY.nameRequiredError),
    ).toBeDefined();
  });

  it("shows amount error and does not call onSubmit when amount is invalid", () => {
    const { onSave } = renderExpenseContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries),
      { target: { value: "-10" } },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText(EDIT_EXPENSE_DIALOG_COPY.amountInvalidError),
    ).toBeDefined();
  });
});

describe("EditExpenseDialog — submit", () => {
  it("calls onSubmit with correct id and values on valid submit", async () => {
    const { onSave } = renderExpenseContainer({
      expense: makeExpense({
        id: "expense-42",
        name: "Gas bill",
        typicalAmount: 80,
      }),
    });
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Updated Gas" } },
    );
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries),
      { target: { value: "95" } },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("expense-42", {
        cardId: undefined,
        isFixed: false,
        name: "Updated Gas",
        type: ReconciliationExpenseType.StatementBalance,
        typicalAmount: 95,
      });
    });
  });

  it.each([
    ["charges it to a card", undefined, "rewards", "rewards", "not-set-aside"],
    ["takes it off its card", "rewards", "", undefined, "statement-balance"],
  ])("%s", async (_name, savedCardId, choice, cardId, type) => {
    const { onSave } = renderExpenseContainer({
      expense: makeExpense({
        cardId: savedCardId,
        type: ReconciliationExpenseType.NotSetAside,
      }),
    });
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: choice },
      },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("expense-1", {
        cardId,
        isFixed: false,
        name: "Electric bill",
        type,
        typicalAmount: 120,
      });
    });
  });

  it("charges it to a card added from the form", async () => {
    const travel = { id: "travel", name: "Travel Card" };
    const cardAdder = {
      close: vi.fn(),
      create: vi.fn().mockResolvedValue(travel),
      mustRetry: false,
    };
    const { onSave, rerender } = renderExpenseContainer({ cardAdder });
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: {
          value: screen
            .getByRole("option", { name: EXPENSE_PAID_FROM_FIELD_COPY.addCard })
            .getAttribute("value"),
        },
      },
    );
    const cardForm = within(
      await screen.findByRole("dialog", {
        name: CREDIT_CARD_DIALOG_COPY.addTitle,
      }),
    );
    fireEvent.change(
      cardForm.getByLabelText(CREDIT_CARD_DIALOG_COPY.nameLabel),
      {
        target: { value: "Travel Card" },
      },
    );
    fireEvent.click(
      cardForm.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.submitButton,
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", {
          name: CREDIT_CARD_DIALOG_COPY.addTitle,
        }),
      ).toBeNull();
    });
    // The new card joins the list the page passes in.
    rerender(
      <EditExpenseDialog
        cardAdder={cardAdder}
        cards={[...cards, travel]}
        expense={makeExpense()}
        onOpenChange={vi.fn()}
        onSubmit={onSave}
        open
      />,
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "expense-1",
        expect.objectContaining({ cardId: "travel" }),
      );
    });
  });

  it.each([
    ["drops a card deleted while the dialog was open", [], undefined],
    ["keeps the card while the cards haven't loaded", undefined, "rewards"],
  ])("%s", async (_name, loadedCards, cardId) => {
    const { onSave } = renderExpenseContainer({
      cards: loadedCards,
      expense: makeExpense({
        cardId: "rewards",
        type: ReconciliationExpenseType.NotSetAside,
      }),
    });
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "expense-1",
        expect.objectContaining({ cardId }),
      );
    });
  });

  it.each([
    ["an expense saved before the setting", undefined, false],
    ["a fixed expense", true, true],
  ])("keeps %s as it was", async (_name, isFixed, expected) => {
    const { onSave } = renderExpenseContainer({
      expense: makeExpense({ isFixed }),
    });
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "expense-1",
        expect.objectContaining({ isFixed: expected }),
      );
    });
  });

  it("makes an expense fixed", async () => {
    const { onSave } = renderExpenseContainer();
    fireEvent.click(screen.getByLabelText(EXPENSE_FIXED_FIELD_COPY.label));
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "expense-1",
        expect.objectContaining({ isFixed: true }),
      );
    });
  });

  it("shows submit error when onSubmit rejects", async () => {
    const { onSave } = renderExpenseContainer();
    onSave.mockRejectedValue(new Error("Network error"));
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(
        screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitError),
      ).toBeDefined();
    });
  });
});

describe("EditExpenseDialog — form reset on close", () => {
  it("clears errors when the dialog is closed", () => {
    const { onOpenChange } = renderExpenseContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "" } },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    expect(
      screen.getByText(EDIT_EXPENSE_DIALOG_COPY.nameRequiredError),
    ).toBeDefined();
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.cancelButton));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("EditExpenseDialog — the card form", () => {
  async function openCardForm() {
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: {
          value: screen
            .getByRole("option", { name: EXPENSE_PAID_FROM_FIELD_COPY.addCard })
            .getAttribute("value"),
        },
      },
    );
    return within(
      await screen.findByRole("dialog", {
        name: CREDIT_CARD_DIALOG_COPY.addTitle,
      }),
    );
  }

  it("tells the card adder when the card form is cancelled", async () => {
    const cardAdder = { close: vi.fn(), create: vi.fn(), mustRetry: false };
    renderExpenseContainer({ cardAdder });
    const cardForm = await openCardForm();
    fireEvent.click(
      cardForm.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.cancelButton,
      }),
    );
    await waitFor(() => {
      expect(cardAdder.close).toHaveBeenCalledOnce();
    });
  });

  it("offers only to send again a card that may have been saved", async () => {
    renderExpenseContainer({
      cardAdder: { close: vi.fn(), create: vi.fn(), mustRetry: true },
    });
    const cardForm = await openCardForm();
    expect(
      cardForm.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.retryButton,
      }),
    ).toBeDefined();
  });
});
