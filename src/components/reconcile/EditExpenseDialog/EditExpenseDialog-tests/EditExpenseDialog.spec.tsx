import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EXPENSE_FIXED_FIELD_COPY } from "@/components/expenses/ExpenseFixedField.copy";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField";
import { EditExpenseDialog } from "@/components/reconcile/EditExpenseDialog";
import { EDIT_EXPENSE_DIALOG_COPY } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialog.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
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

function makeExpense(
  overrides: Partial<ReconciliationExpense> = {},
): ReconciliationExpense {
  return {
    id: "expense-1",
    name: "Electric bill",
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
    accounts,
    cards,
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
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_EXPENSE_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
  });

  it("shows amount error and does not call onSubmit when amount is invalid", () => {
    const { onSave } = renderExpenseContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries),
      { target: { value: "0" } },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText(EDIT_EXPENSE_DIALOG_COPY.amountInvalidError),
    ).toBeDefined();
  });

  it("asks for the amount, by its shown label, when it is empty", () => {
    renderExpenseContainer();
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries),
      { target: { value: "" } },
    );
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries,
        }),
      ),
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
        isFixed: false,
        name: "Updated Gas",
        paidFrom: { kind: "everyday" },
        typicalAmount: 95,
      });
    });
  });

  it.each([
    [
      "charges it to a card",
      {},
      "card:rewards",
      { cardId: "rewards", kind: "card" },
    ],
    [
      "pays it from one account",
      { cardId: "rewards" },
      "account:checking",
      { accountId: "checking", kind: "account" },
    ],
    [
      "returns it to any Everyday account",
      { payingAccountId: "checking" },
      "",
      { kind: "everyday" },
    ],
  ])("%s", async (_name, saved, choice, paidFrom) => {
    const { onSave } = renderExpenseContainer({
      expense: makeExpense(saved),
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
        isFixed: false,
        name: "Electric bill",
        paidFrom,
        typicalAmount: 120,
      });
    });
  });

  it.each([
    [
      "drops a card deleted while the dialog was open",
      { accounts, cards: [] },
      { cardId: "rewards" },
      { kind: "everyday" },
    ],
    [
      "keeps the card while the cards haven't loaded",
      { accounts, cards: undefined },
      { cardId: "rewards" },
      { cardId: "rewards", kind: "card" },
    ],
    [
      "drops an account deleted while the dialog was open",
      { accounts: [], cards },
      { payingAccountId: "checking" },
      { kind: "everyday" },
    ],
    [
      "keeps the account while the accounts haven't loaded",
      { accounts: undefined, cards },
      { payingAccountId: "checking" },
      { accountId: "checking", kind: "account" },
    ],
  ])("%s", async (_name, loaded, saved, paidFrom) => {
    const { onSave } = renderExpenseContainer({
      ...loaded,
      expense: makeExpense(saved),
    });
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.submitButton));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "expense-1",
        expect.objectContaining({ paidFrom }),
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
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_EXPENSE_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
    fireEvent.click(screen.getByText(EDIT_EXPENSE_DIALOG_COPY.cancelButton));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
