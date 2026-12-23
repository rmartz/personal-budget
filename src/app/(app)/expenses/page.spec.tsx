import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ExpensesPage from "@/app/(app)/expenses/page";
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField";
import { EXPENSE_SUMMARY_COPY } from "@/components/expenses/ExpenseSummary/ExpenseSummary.copy";
import { EXPENSES_VIEW_COPY } from "@/components/expenses/ExpensesView/ExpensesView.copy";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { DELETE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/DeleteExpenseDialog.copy";
import { EDIT_EXPENSE_DIALOG_COPY } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialog.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

const mocks = vi.hoisted(() => ({
  cardsArgs: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  useReconciliationExpenses: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));

vi.mock("@/hooks/use-credit-cards", () => ({
  useCreditCards: (...args: unknown[]) => {
    mocks.cardsArgs(...args);
    return {
      creditCards: [{ id: "rewards", name: "Rewards Card" }],
      error: undefined,
      isLoading: false,
      loadedCards: [{ id: "rewards", name: "Rewards Card" }],
    };
  },
}));

vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    error: undefined,
    isLoading: false,
    loadedAccounts: [
      {
        id: "checking",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
  }),
}));

vi.mock("@/hooks/use-reconciliation-expenses", () => ({
  useReconciliationExpenses: mocks.useReconciliationExpenses,
}));

vi.mock("@/services/reconciliation-expenses", () => ({
  createReconciliationExpense: mocks.create,
  deleteReconciliationExpense: mocks.remove,
  updateReconciliationExpense: mocks.update,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.useReconciliationExpenses.mockReturnValue({
    error: undefined,
    isLoading: false,
    reconciliationExpenses: [
      {
        id: "e1",
        name: "Credit card",
        typicalAmount: 850,
      },
    ],
  });
});

afterEach(cleanup);

function clickButton(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function openAndConfirmDelete() {
  clickButton(EXPENSES_VIEW_COPY.deleteAriaLabel("Credit card"));
  clickButton(DELETE_EXPENSE_DIALOG_COPY.confirmButton);
}

describe("ExpensesPage", () => {
  it("shows the load error when the expenses read fails", () => {
    mocks.useReconciliationExpenses.mockReturnValue({
      error: new Error("permission denied"),
      isLoading: false,
      reconciliationExpenses: [],
    });
    render(<ExpensesPage />);
    expect(screen.getByRole("alert").textContent).toBe(
      EXPENSES_VIEW_COPY.loadError,
    );
  });

  it("shows the loading message while the expenses load", () => {
    mocks.useReconciliationExpenses.mockReturnValue({
      error: undefined,
      isLoading: true,
      reconciliationExpenses: [],
    });
    render(<ExpensesPage />);
    expect(screen.getByText(EXPENSES_VIEW_COPY.loading)).toBeDefined();
  });

  it("shows an expense charged to a deleted card as Everyday", () => {
    mocks.useReconciliationExpenses.mockReturnValue({
      error: undefined,
      isLoading: false,
      reconciliationExpenses: [
        {
          cardId: "gone",
          id: "gym",
          name: "Gym",
          typicalAmount: 40,
        },
      ],
    });
    render(<ExpensesPage />);
    expect(screen.getByRole("listitem").textContent).toContain(
      EXPENSE_SUMMARY_COPY.notChargedToCard,
    );
  });

  it("checks the cards against the expenses", () => {
    render(<ExpensesPage />);
    expect(mocks.cardsArgs).toHaveBeenLastCalledWith("uid-1", [
      expect.objectContaining({ id: "e1" }),
    ]);
  });

  it("creates the entered expense for the signed-in user", async () => {
    render(<ExpensesPage />);
    clickButton(EXPENSES_VIEW_COPY.addExpenseButton);
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Internet" } },
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "70" } },
    );
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: "card:rewards" },
      },
    );
    clickButton(CREATE_EXPENSE_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledExactlyOnceWith("uid-1", {
        cardId: "rewards",
        payingAccountId: undefined,
        createdMonth: currentReconciliationMonth(),
        isFixed: true,
        name: "Internet",
        typicalAmount: 70,
      });
    });
  });

  it("saves an edit to the chosen expense, paid from one account", async () => {
    render(<ExpensesPage />);
    clickButton(EXPENSES_VIEW_COPY.editAriaLabel("Credit card"));
    fireEvent.change(
      screen.getByLabelText(EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries),
      { target: { value: "900" } },
    );
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: "account:checking" },
      },
    );
    clickButton(EDIT_EXPENSE_DIALOG_COPY.submitButton);
    await waitFor(() => {
      expect(mocks.update).toHaveBeenCalledExactlyOnceWith("uid-1", "e1", {
        cardId: undefined,
        payingAccountId: "checking",
        isFixed: false,
        name: "Credit card",
        typicalAmount: 900,
      });
    });
  });

  it("deletes the chosen expense once confirmed", async () => {
    render(<ExpensesPage />);
    openAndConfirmDelete();
    await waitFor(() => {
      expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("uid-1", "e1");
    });
  });

  it("shows an error in the dialog when the delete fails", async () => {
    mocks.remove.mockRejectedValue(new Error("network"));
    render(<ExpensesPage />);
    openAndConfirmDelete();
    expect((await screen.findByRole("alert")).textContent).toBe(
      DELETE_EXPENSE_DIALOG_COPY.deleteError,
    );
  });
});
