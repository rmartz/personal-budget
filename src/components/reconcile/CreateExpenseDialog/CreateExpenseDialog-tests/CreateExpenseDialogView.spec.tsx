import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { CreateExpenseDialogView } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialogView";

afterEach(cleanup);

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  name: "",
  onNameChange: vi.fn(),
  cardId: undefined,
  cards: [{ id: "rewards", name: "Rewards Card" }],
  onAddAsCard: vi.fn(),
  onAddCard: vi.fn(),
  onCardIdChange: vi.fn(),
  onDismissCardBill: vi.fn(),
  typicalAmount: "",
  onTypicalAmountChange: vi.fn(),
  nameError: undefined,
  typicalAmountError: undefined,
  submitError: undefined,
  onSubmit: vi.fn(),
  isFixed: true,
  isSubmitting: false,
  onIsFixedChange: vi.fn(),
};

describe("CreateExpenseDialogView — opening the creation form", () => {
  it("renders the dialog title", () => {
    render(<CreateExpenseDialogView {...baseProps} />);
    expect(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.title)).toBeDefined();
  });

  it("renders the name field", () => {
    render(<CreateExpenseDialogView {...baseProps} />);
    expect(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
    ).toBeDefined();
  });

  it("renders the monthly amount field", () => {
    render(<CreateExpenseDialogView {...baseProps} />);
    expect(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
    ).toBeDefined();
  });
});

describe("CreateExpenseDialogView — name field", () => {
  it("calls onNameChange when the name field changes", () => {
    const onNameChange = vi.fn();
    render(
      <CreateExpenseDialogView {...baseProps} onNameChange={onNameChange} />,
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.nameLabel),
      { target: { value: "Electric bill" } },
    );
    expect(onNameChange).toHaveBeenCalledWith("Electric bill");
  });

  it("shows nameError when provided", () => {
    render(
      <CreateExpenseDialogView
        {...baseProps}
        nameError={CREATE_EXPENSE_DIALOG_COPY.nameRequiredError}
      />,
    );
    expect(
      screen.getByText(CREATE_EXPENSE_DIALOG_COPY.nameRequiredError),
    ).toBeDefined();
  });
});

describe("CreateExpenseDialogView — card field", () => {
  it("reports the chosen card", () => {
    const onCardIdChange = vi.fn();
    render(
      <CreateExpenseDialogView
        {...baseProps}
        onCardIdChange={onCardIdChange}
      />,
    );
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: "rewards" },
      },
    );
    expect(onCardIdChange).toHaveBeenCalledExactlyOnceWith("rewards");
  });
});

describe("CreateExpenseDialogView — card's bill prompt", () => {
  it("shows no prompt for an ordinary name", () => {
    render(<CreateExpenseDialogView {...baseProps} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it.each([
    ["card-bill", CREATE_EXPENSE_DIALOG_COPY.cardBillNote],
    ["existing-card", CREATE_EXPENSE_DIALOG_COPY.existingCardNote],
  ] as const)("explains a %s name", (cardBill, note) => {
    render(<CreateExpenseDialogView {...baseProps} cardBill={cardBill} />);
    expect(screen.getByRole("status").querySelector("p")?.textContent).toBe(
      note,
    );
  });

  it.each([
    ["offers", "card-bill", 1],
    ["doesn't offer", "existing-card", 0],
  ] as const)("%s adding a %s name as a card", (_name, cardBill, count) => {
    render(<CreateExpenseDialogView {...baseProps} cardBill={cardBill} />);
    expect(
      screen.queryAllByRole("button", {
        name: CREATE_EXPENSE_DIALOG_COPY.addAsCardButton,
      }),
    ).toHaveLength(count);
  });

  it("reports adding it as a card", () => {
    const onAddAsCard = vi.fn();
    render(
      <CreateExpenseDialogView
        {...baseProps}
        cardBill="card-bill"
        onAddAsCard={onAddAsCard}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: CREATE_EXPENSE_DIALOG_COPY.addAsCardButton,
      }),
    );
    expect(onAddAsCard).toHaveBeenCalledOnce();
  });

  it("reports keeping it as an expense", () => {
    const onDismissCardBill = vi.fn();
    render(
      <CreateExpenseDialogView
        {...baseProps}
        cardBill="card-bill"
        onDismissCardBill={onDismissCardBill}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: CREATE_EXPENSE_DIALOG_COPY.keepAsExpenseButton,
      }),
    );
    expect(onDismissCardBill).toHaveBeenCalledOnce();
  });
});

describe("CreateExpenseDialogView — monthly amount field", () => {
  it("calls onTypicalAmountChange when the amount field changes", () => {
    const onTypicalAmountChange = vi.fn();
    render(
      <CreateExpenseDialogView
        {...baseProps}
        onTypicalAmountChange={onTypicalAmountChange}
      />,
    );
    fireEvent.change(
      screen.getByLabelText(CREATE_EXPENSE_DIALOG_COPY.amountLabel),
      { target: { value: "350" } },
    );
    expect(onTypicalAmountChange).toHaveBeenCalledWith("350");
  });

  it("shows typicalAmountError when provided", () => {
    render(
      <CreateExpenseDialogView
        {...baseProps}
        typicalAmountError={CREATE_EXPENSE_DIALOG_COPY.amountInvalidError}
      />,
    );
    expect(
      screen.getByText(CREATE_EXPENSE_DIALOG_COPY.amountInvalidError),
    ).toBeDefined();
  });
});

describe("CreateExpenseDialogView — submit", () => {
  it("renders the submit button", () => {
    render(<CreateExpenseDialogView {...baseProps} />);
    expect(
      screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton),
    ).toBeDefined();
  });

  it("calls onSubmit when the form is submitted", () => {
    const onSubmit = vi.fn();
    render(<CreateExpenseDialogView {...baseProps} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitButton));
    expect(onSubmit).toHaveBeenCalled();
  });

  it("shows submitError when provided", () => {
    render(
      <CreateExpenseDialogView
        {...baseProps}
        submitError={CREATE_EXPENSE_DIALOG_COPY.submitError}
      />,
    );
    expect(
      screen.getByText(CREATE_EXPENSE_DIALOG_COPY.submitError),
    ).toBeDefined();
  });

  it("disables the submit button while isSubmitting", () => {
    render(<CreateExpenseDialogView {...baseProps} isSubmitting={true} />);
    const creatingBtn = screen
      .getByText(CREATE_EXPENSE_DIALOG_COPY.creatingButton)
      .closest("button");
    expect(creatingBtn?.disabled).toBe(true);
  });
});

describe("CreateExpenseDialogView — amount label", () => {
  it.each([
    ["exact for a fixed expense", true, CREATE_EXPENSE_DIALOG_COPY.amountLabel],
    [
      "typical for a varying one",
      false,
      CREATE_EXPENSE_DIALOG_COPY.amountLabelVaries,
    ],
  ])("calls the amount %s", (_name, isFixed, label) => {
    render(<CreateExpenseDialogView {...baseProps} isFixed={isFixed} />);
    expect(screen.getByLabelText(label)).toBeDefined();
  });
});
