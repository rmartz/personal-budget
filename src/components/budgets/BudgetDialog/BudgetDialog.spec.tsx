import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_DIALOG_COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";

afterEach(cleanup);

function renderDialog(props: Partial<Parameters<typeof BudgetDialog>[0]> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const onOpenChange = vi.fn();
  render(
    <BudgetDialog
      open={true}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { onSubmit, onOpenChange };
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("BudgetDialog", () => {
  it("creates a budget with its name, monthly amount and cap", async () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "  Eating Out ");
    fill(BUDGET_DIALOG_COPY.amountLabel, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        monthlyAmount: 60,
        name: "Eating Out",
        targetAmount: 300,
      });
    });
  });

  it("asks for a name", () => {
    const { onSubmit } = renderDialog();
    fill(BUDGET_DIALOG_COPY.amountLabel, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.nameRequired,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for an amount above zero", () => {
    renderDialog();
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(BUDGET_DIALOG_COPY.amountLabel, "0");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.amountInvalid,
    );
  });

  it("starts an edit from the budget's cap", () => {
    renderDialog({
      budget: { monthlyAmount: 40, name: "Clothes", targetAmount: 120 },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(BUDGET_DIALOG_COPY.amountLabel)
        .value,
    ).toBe("120");
  });

  it("starts an edit from the budget's monthly amount", () => {
    renderDialog({
      budget: { monthlyAmount: 40, name: "Clothes", targetAmount: 120 },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(BUDGET_DIALOG_COPY.monthlyLabel)
        .value,
    ).toBe("40");
  });

  it("asks for a monthly amount", () => {
    const { onSubmit } = renderDialog({
      budget: { name: "Clothes", targetAmount: 120 },
    });
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.saveButton }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      BUDGET_DIALOG_COPY.amountInvalid,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says when the budget couldn't be saved", async () => {
    renderDialog({ onSubmit: vi.fn().mockRejectedValue(new Error("offline")) });
    fill(BUDGET_DIALOG_COPY.nameLabel, "Eating Out");
    fill(BUDGET_DIALOG_COPY.amountLabel, "300");
    fill(BUDGET_DIALOG_COPY.monthlyLabel, "60");
    fireEvent.click(
      screen.getByRole("button", { name: BUDGET_DIALOG_COPY.createButton }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      BUDGET_DIALOG_COPY.submitError,
    );
  });

  it("starts each opening from the budget as it is now", () => {
    const props = {
      onOpenChange: vi.fn(),
      onSubmit: vi.fn().mockResolvedValue(undefined),
    };
    const { rerender } = render(
      <BudgetDialog
        {...props}
        open={false}
        budget={{ name: "Clothes", targetAmount: 120 }}
      />,
    );
    rerender(
      <BudgetDialog
        {...props}
        open={true}
        budget={{ name: "Clothes", targetAmount: 150 }}
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(BUDGET_DIALOG_COPY.amountLabel)
        .value,
    ).toBe("150");
  });
});
