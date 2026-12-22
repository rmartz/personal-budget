import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalsListView } from "@/components/goals/GoalsListView";

afterEach(cleanup);

function renderView(onAddGoal?: () => void) {
  render(
    <GoalsListView
      goals={[]}
      ledgerNames={{}}
      isLoading={false}
      onAddGoal={onAddGoal}
    />,
  );
}

describe("GoalsListView — Add goal (#1115)", () => {
  it("opens New goal from the heading's Add goal button", () => {
    const onAddGoal = vi.fn();
    renderView(onAddGoal);
    fireEvent.click(
      screen.getByRole("button", { name: GOALS_LIST_COPY.addGoalButton }),
    );
    expect(onAddGoal).toHaveBeenCalledOnce();
  });

  it("has no Add goal button while there is no ledger to add to", () => {
    renderView();
    expect(
      screen.queryByRole("button", { name: GOALS_LIST_COPY.addGoalButton }),
    ).toBeNull();
  });
});
