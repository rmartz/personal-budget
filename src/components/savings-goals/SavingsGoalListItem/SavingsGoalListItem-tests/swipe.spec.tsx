import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import {
  EDIT_SAVINGS_GOAL_DIALOG_COPY,
  SAVINGS_GOAL_LIST_ITEM_COPY,
} from "@/components/savings-goals/copy";
import { SavingsGoalListItem } from "@/components/savings-goals/SavingsGoalListItem";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

stubSwipeActionsWidth(160);
afterEach(cleanup);

const goal: FundedGoal = {
  id: "goal-1",
  ledgerId: "ledger-1",
  name: "Vacation",
  targetAmount: 3000,
  fundedAmount: 650,
  owedAmount: 0,
  priority: 1,
  purchases: [],
  closedPeriods: [],
};

function renderRow(onDelete = vi.fn()) {
  render(
    <table>
      <tbody>
        <SavingsGoalListItem
          swipe={CLOSED_SWIPE}
          goal={goal}
          ledger={{ cashCap: 1000, name: "Travel" }}
          rank={1}
          onDelete={onDelete}
          onEdit={vi.fn().mockResolvedValue(undefined)}
        />
      </tbody>
    </table>,
  );
}

describe("SavingsGoalListItem — on a touch screen", () => {
  it("swipes to Edit, which opens Edit goal", async () => {
    renderRow();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(
      await screen.findByText(EDIT_SAVINGS_GOAL_DIALOG_COPY.dialogTitle),
    ).toBeDefined();
  });

  it("swipes to Delete, which asks first", async () => {
    const onDelete = vi.fn();
    renderRow(onDelete);
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(
      await screen.findByText(SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmTitle),
    ).toBeDefined();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("hides its own Edit and ⋯ buttons, keeping them for the keyboard", () => {
    renderRow();
    for (const name of [
      EDIT_SAVINGS_GOAL_DIALOG_COPY.editAriaLabel({ name: goal.name }),
      SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
    ]) {
      expect(screen.getByRole("button", { name }).className).toContain(
        HIDDEN_ON_TOUCH_SCREENS,
      );
    }
  });

  it("ends in a chevron, as the row opens the goal", () => {
    renderRow();
    expect(document.querySelector("[data-row-chevron]")).not.toBeNull();
  });
});

describe("SavingsGoalListItem — in a narrow card (#1262)", () => {
  it("shows its progress and target under its name", () => {
    renderRow();
    const details = document.querySelector<HTMLElement>(
      "[data-goal-narrow-details]",
    );
    expect(details?.closest("td")?.textContent).toContain(goal.name);
    expect(
      details?.querySelector("[data-goal-progress-narrow]"),
    ).not.toBeNull();
    expect(details?.textContent).toContain(
      SAVINGS_GOAL_LIST_ITEM_COPY.narrowTargetLabel({ amount: "$3,000.00" }),
    );
  });

  it("keeps the target's cash cap warning under the name", () => {
    renderRow();
    const details = document.querySelector("[data-goal-narrow-details]");
    expect(details?.textContent).toContain(
      GOAL_CASH_CAP_WARNING_COPY.label("$1,000.00"),
    );
  });
});
