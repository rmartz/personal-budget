import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { CreateExpenseDialogView } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  name: "",
  onNameChange: vi.fn(),
  accounts: [],
  cards: [{ id: "rewards", name: "Rewards Card" }],
  onPaidFromChange: vi.fn(),
  paidFrom: { kind: "everyday" } as const,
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
        nameError={FORM_ERRORS_COPY.requiredField({
          field: CREATE_EXPENSE_DIALOG_COPY.nameLabel,
        })}
      />,
    );
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: CREATE_EXPENSE_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
  });
});

describe("CreateExpenseDialogView — Paid from field", () => {
  it("reports the chosen card", () => {
    const onPaidFromChange = vi.fn();
    render(
      <CreateExpenseDialogView
        {...baseProps}
        onPaidFromChange={onPaidFromChange}
      />,
    );
    fireEvent.change(
      screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label),
      {
        target: { value: "card:rewards" },
      },
    );
    expect(onPaidFromChange).toHaveBeenCalledExactlyOnceWith({
      cardId: "rewards",
      kind: "card",
    });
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
