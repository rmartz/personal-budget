import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem";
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

// A row shows its progress and target twice, for a wide card and under the
// name for a narrow one (#1262): these read the wide ones.
function wideProgress() {
  const cell = document.querySelector<HTMLElement>("[data-goal-progress]");
  if (cell === null) throw new Error("No progress cell");
  return within(cell);
}

function wideTarget() {
  const cell = document.querySelector<HTMLElement>("[data-goal-target]");
  if (cell === null) throw new Error("No target cell");
  return within(cell);
}

describe("When fundedAmount >= targetAmount, progress displays as fully funded", () => {
  it("shows the funded label when fundedAmount equals targetAmount", () => {
    const goal = makeSavingsGoal({ fundedAmount: 5000, targetAmount: 5000 });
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
      wideProgress().getByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeDefined();
  });

  it("shows the funded label when fundedAmount exceeds targetAmount", () => {
    const goal = makeSavingsGoal({ fundedAmount: 5500, targetAmount: 5000 });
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
      wideProgress().getByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeDefined();
  });

  it("does not display a raw percentage above 100 when overfunded", () => {
    const goal = makeSavingsGoal({ fundedAmount: 5500, targetAmount: 5000 });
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
    expect(screen.queryByText("110%")).toBeNull();
  });
});

describe("When targetAmount is 0, the goal is not considered funded", () => {
  it("does not display the funded label when targetAmount and fundedAmount are both 0", () => {
    const goal = makeSavingsGoal({ fundedAmount: 0, targetAmount: 0 });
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
      wideProgress().queryByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeNull();
  });
});

describe("dropdownOpen prop controls the dropdown menu open state statically", () => {
  it("shows the delete menu item immediately when dropdownOpen is true", () => {
    const goal = makeSavingsGoal();
    render(
      <table>
        <tbody>
          <SavingsGoalListItemView
            swipe={CLOSED_SWIPE}
            goal={goal}
            deleteDialogOpen={false}
            dropdownOpen={true}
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
      screen.getByRole("menuitem", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
      }),
    ).toBeDefined();
  });

  it("does not show the delete menu item when dropdownOpen is false", () => {
    const goal = makeSavingsGoal();
    render(
      <table>
        <tbody>
          <SavingsGoalListItemView
            swipe={CLOSED_SWIPE}
            goal={goal}
            deleteDialogOpen={false}
            dropdownOpen={false}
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
      screen.queryByRole("menuitem", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
      }),
    ).toBeNull();
  });

  it("omitting dropdownOpen leaves menu closed by default", () => {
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
      screen.queryByRole("menuitem", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
      }),
    ).toBeNull();
  });
});

describe("A target above the ledger's cash cap shows a warning", () => {
  function renderRow(cashCap: number | undefined) {
    render(
      <table>
        <tbody>
          <SavingsGoalListItemView
            swipe={CLOSED_SWIPE}
            goal={makeSavingsGoal({ targetAmount: 5000 })}
            ledger={{ cashCap, name: "Vacation" }}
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
  }

  it("warns when the target is above the cash cap", () => {
    renderRow(1000);
    expect(
      wideTarget().getByText(GOAL_CASH_CAP_WARNING_COPY.label("$1,000.00")),
    ).toBeDefined();
  });

  it("does not warn when the target is within the cash cap", () => {
    renderRow(9000);
    expect(
      wideTarget().queryByText(GOAL_CASH_CAP_WARNING_COPY.label("$9,000.00")),
    ).toBeNull();
  });
});
