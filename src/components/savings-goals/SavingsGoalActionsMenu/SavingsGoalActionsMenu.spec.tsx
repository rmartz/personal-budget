import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";

afterEach(cleanup);

describe("SavingsGoalActionsMenu", () => {
  it("opens the delete dialog from Delete", () => {
    const onDeleteMenuClick = vi.fn();
    render(
      <SavingsGoalActionsMenu
        onDeleteMenuClick={onDeleteMenuClick}
        open={true}
      />,
    );
    fireEvent.click(
      screen.getByRole("menuitem", {
        name: SAVINGS_GOAL_LIST_ITEM_COPY.deleteMenuLabel,
      }),
    );
    expect(onDeleteMenuClick).toHaveBeenCalledOnce();
  });

  it("offers no move items: rows reorder by dragging (#1171)", () => {
    render(<SavingsGoalActionsMenu onDeleteMenuClick={vi.fn()} open={true} />);
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
  });
});
