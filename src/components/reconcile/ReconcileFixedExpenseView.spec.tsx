import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AMOUNT_TEXT_CLASS } from "@/components/currency-input";
import { AMOUNT_ASIDE_CLASS } from "@/components/reconcile/amount-row-columns";
import {
  ReconcileFixedExpenseView,
  type ReconcileFixedExpenseViewProps,
} from "@/components/reconcile/ReconcileFixedExpenseView";
import { RECONCILE_FIXED_EXPENSE_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileFixedExpenseView.copy";

afterEach(cleanup);

function renderExpense(props: Partial<ReconcileFixedExpenseViewProps> = {}) {
  const onEdit = vi.fn();
  render(
    <ul>
      <ReconcileFixedExpenseView
        amount={1900}
        name="Rent"
        onEdit={onEdit}
        {...props}
      />
    </ul>,
  );
  return onEdit;
}

describe("ReconcileFixedExpenseView", () => {
  it("shows the amount the month counts", () => {
    renderExpense({ amount: 1800 });
    expect(screen.getByText("$1,800.00")).toBeDefined();
  });

  it("has no input", () => {
    renderExpense();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("opens the expense", () => {
    const onEdit = renderExpense();
    fireEvent.click(
      screen.getByRole("button", { name: COPY.editAriaLabel("Rent") }),
    );
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it("lines the amount up with the text in the inputs", () => {
    renderExpense({ amount: 1800 });
    expect(screen.getByText("$1,800.00").className).toContain(
      AMOUNT_TEXT_CLASS,
    );
  });

  it("puts Edit in the column an estimate's marker uses", () => {
    renderExpense();
    expect(
      screen.getByRole("button", { name: COPY.editAriaLabel("Rent") })
        .parentElement?.className,
    ).toBe(AMOUNT_ASIDE_CLASS);
  });

  it("wraps a long name rather than cutting it off", () => {
    renderExpense({ name: "Homeowners association dues" });
    const name = screen.getByText("Homeowners association dues");
    expect(name.className).toContain("break-words");
    expect(name.className).not.toContain("truncate");
  });
});
