import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExpensesView } from "@/components/expenses/ExpensesView";
import { EXPENSES_VIEW_COPY } from "@/components/expenses/ExpensesView/ExpensesView.copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";

afterEach(cleanup);

const insurance: ReconciliationExpense = {
  id: "e1",
  name: "Car Insurance",
  typicalAmount: 120,
};

function renderView(
  handlers: { onDeleteExpense?: () => void; onEditExpense?: () => void } = {},
) {
  return render(
    <ExpensesView
      accounts={[]}
      cards={[]}
      expenses={[insurance]}
      onAddExpense={vi.fn()}
      onDeleteExpense={handlers.onDeleteExpense ?? vi.fn()}
      onEditExpense={handlers.onEditExpense ?? vi.fn()}
    />,
  );
}

describe("ExpensesView — row actions on touch screens", () => {
  it("shows a chevron, so the row reads as opening the expense", () => {
    const { container } = renderView();
    expect(container.querySelector("[data-row-chevron]")).not.toBeNull();
  });

  it("hides the Edit and Delete buttons on touch screens, which swipe instead", () => {
    renderView();
    expect(
      screen.getByRole("button", {
        name: EXPENSES_VIEW_COPY.editAriaLabel(insurance.name),
      }).className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
    expect(
      screen.getByRole("button", {
        name: EXPENSES_VIEW_COPY.deleteAriaLabel(insurance.name),
      }).className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("edits the expense from the swipe's Edit", () => {
    const onEditExpense = vi.fn();
    renderView({ onEditExpense });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(onEditExpense).toHaveBeenCalledWith(insurance);
  });

  it("deletes the expense from the swipe's Delete", () => {
    const onDeleteExpense = vi.fn();
    renderView({ onDeleteExpense });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDeleteExpense).toHaveBeenCalledWith(insurance);
  });
});
