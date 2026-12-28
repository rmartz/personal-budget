import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import {
  SavingsGoalListItem,
  SavingsGoalListItemView,
} from "@/components/savings-goals/SavingsGoalListItem";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeSavingsGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Emergency Fund",
    targetAmount: 5000,
    fundedAmount: 1000,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const noop = vi.fn().mockResolvedValue(undefined);

describe("A delete action is available on each goal row", () => {
  it("renders an overflow menu button", () => {
    const goal = makeSavingsGoal();
    render(
      <table>
        <tbody>
          <SavingsGoalListItemView
            swipe={CLOSED_SWIPE}
            goal={goal}
            deleteDialogOpen={false}
            rank={1}
            onDeleteDialogOpenChange={vi.fn()}
            onDeleteMenuClick={vi.fn()}
            onDeleteConfirm={vi.fn()}
            onEdit={noop}
          />
        </tbody>
      </table>,
    );
    expect(
      screen.getByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    ).toBeDefined();
  });

  it("renders a delete option in the overflow menu", async () => {
    const goal = makeSavingsGoal();
    render(
      <table>
        <tbody>
          <SavingsGoalListItemView
            swipe={CLOSED_SWIPE}
            goal={goal}
            deleteDialogOpen={false}
            rank={1}
            onDeleteDialogOpenChange={vi.fn()}
            onDeleteMenuClick={vi.fn()}
            onDeleteConfirm={vi.fn()}
            onEdit={noop}
          />
        </tbody>
      </table>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    const deleteMenuItem = await screen.findByRole("menuitem", {
      name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
    });
    expect(deleteMenuItem).toBeDefined();
  });
});

describe("A confirmation dialog explains where the goal's funding goes", () => {
  it("shows the confirmation dialog title when delete is selected", async () => {
    const goal = makeSavingsGoal();
    render(
      <table>
        <tbody>
          <SavingsGoalListItem
            swipe={CLOSED_SWIPE}
            goal={goal}
            rank={1}
            onDelete={vi.fn()}
            onEdit={noop}
          />
        </tbody>
      </table>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    const deleteMenuItem = await screen.findByRole("menuitem", {
      name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
    });
    fireEvent.click(deleteMenuItem);
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmTitle),
    ).toBeDefined();
  });

  it("says where the goal's funding goes in the dialog", async () => {
    const goal = makeSavingsGoal({ fundedAmount: 1000 });
    render(
      <table>
        <tbody>
          <SavingsGoalListItem
            swipe={CLOSED_SWIPE}
            goal={goal}
            rank={1}
            onDelete={vi.fn()}
            onEdit={noop}
          />
        </tbody>
      </table>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    const deleteMenuItem = await screen.findByRole("menuitem", {
      name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
    });
    fireEvent.click(deleteMenuItem);
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmDescription),
    ).toBeDefined();
  });
});

describe("Confirming deletes the goal via the service layer", () => {
  it("calls onDelete with the goal id when the confirm button is clicked", async () => {
    const onDelete = vi.fn();
    const goal = makeSavingsGoal({ id: "goal-abc" });
    render(
      <table>
        <tbody>
          <SavingsGoalListItem
            swipe={CLOSED_SWIPE}
            goal={goal}
            rank={1}
            onDelete={onDelete}
            onEdit={noop}
          />
        </tbody>
      </table>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    const deleteMenuItem = await screen.findByRole("menuitem", {
      name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
    });
    fireEvent.click(deleteMenuItem);
    // Query by role: the overflow menu's "Delete" entry is a `menuitem` and may
    // still be mounted while the confirmation dialog is open, so a text-only
    // query is ambiguous.
    fireEvent.click(
      await screen.findByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmButton,
      }),
    );
    expect(onDelete).toHaveBeenCalledWith("goal-abc");
  });

  it("does not call onDelete when Cancel is clicked", async () => {
    const onDelete = vi.fn();
    const goal = makeSavingsGoal();
    render(
      <table>
        <tbody>
          <SavingsGoalListItem
            swipe={CLOSED_SWIPE}
            goal={goal}
            rank={1}
            onDelete={onDelete}
            onEdit={noop}
          />
        </tbody>
      </table>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    const deleteMenuItem = await screen.findByRole("menuitem", {
      name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
    });
    fireEvent.click(deleteMenuItem);
    fireEvent.click(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.deleteCancelButton),
    );
    expect(onDelete).not.toHaveBeenCalled();
  });
});
