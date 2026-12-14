import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ReconcileFixedExpenseView,
  type ReconcileFixedExpenseViewProps,
} from "./ReconcileFixedExpenseView";
import { RECONCILE_FIXED_EXPENSE_VIEW_COPY as COPY } from "./ReconcileFixedExpenseView.copy";

afterEach(cleanup);

function renderExpense(props: Partial<ReconcileFixedExpenseViewProps> = {}) {
  const onEdit = vi.fn();
  render(
    <ul>
      <ReconcileFixedExpenseView
        currentAmount={1900}
        name="Rent"
        onEdit={onEdit}
        {...props}
      />
    </ul>,
  );
  return onEdit;
}

const savedMonth = { isSaved: true, savedAmount: 1800 };

describe("ReconcileFixedExpenseView", () => {
  it("shows the amount", () => {
    renderExpense();
    expect(screen.getByText("$1,900.00")).toBeDefined();
  });

  it("has no input", () => {
    renderExpense();
    expect(screen.queryByRole("spinbutton")).toBeNull();
  });

  it("opens the expense", () => {
    const onEdit = renderExpense();
    fireEvent.click(
      screen.getByRole("button", { name: COPY.editAriaLabel("Rent") }),
    );
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it("shows the saved amount when the month is shown as saved", () => {
    renderExpense({ ...savedMonth, showsSavedAmount: true });
    expect(screen.getByText("$1,800.00")).toBeDefined();
  });

  it.each([
    [
      "the expense's amount beside the saved one",
      true,
      COPY.expenseNow("$1,900.00"),
    ],
    ["the saved amount beside the expense's", false, COPY.savedAs("$1,800.00")],
  ])("notes %s when they differ", (_name, showsSavedAmount, note) => {
    renderExpense({ ...savedMonth, showsSavedAmount });
    expect(screen.getByText(note)).toBeDefined();
  });

  it("notes an expense the saved month doesn't have", () => {
    renderExpense({ isSaved: true, showsSavedAmount: true });
    expect(screen.getByText(COPY.notSaved)).toBeDefined();
  });

  it.each([
    ["never saved", {}],
    ["saved with the same amount", { isSaved: true, savedAmount: 1900 }],
  ])("shows no note for a month %s", (_name, props) => {
    renderExpense(props);
    expect(screen.getByRole("listitem").textContent).toBe(
      `Rent$1,900.00${COPY.editButton}`,
    );
  });
});
