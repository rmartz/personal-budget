import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(
  overrides: Partial<FundedSavingsGoal> = {},
): FundedSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Silverthorne Ski Trip",
    targetAmount: 3000,
    fundedAmount: 1200,
    priority: 1,
    kind: "multi",
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const overspentGoal = makeGoal({
  fundedAmount: 7228.96,
  purchases: [
    { id: "p1", amount: 5025.31, date: "2026-11-24" },
    { id: "p2", amount: 2203.65, date: "2026-12-16" },
  ],
});

function renderRow(goal: FundedSavingsGoal) {
  render(
    <table>
      <tbody>
        <SavingsGoalListItemView
          goal={goal}
          deleteDialogOpen={false}
          isFirst={true}
          isLast={true}
          prevGoalId={undefined}
          nextGoalId={undefined}
          onDeleteDialogOpenChange={vi.fn()}
          onDeleteMenuClick={vi.fn()}
          onDeleteConfirm={vi.fn()}
          onEdit={vi.fn()}
          onReorder={vi.fn()}
        />
      </tbody>
    </table>,
  );
}

describe("SavingsGoalListItemView — standing", () => {
  it("shows the funded percentage while still funding", () => {
    renderRow(makeGoal());
    expect(screen.getByText("40%")).toBeDefined();
  });

  it("says a goal funded to its target is funded", () => {
    renderRow(makeGoal({ fundedAmount: 3000 }));
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeDefined();
  });

  it("says a goal spent past its target is overspent", () => {
    renderRow(overspentGoal);
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel),
    ).toBeDefined();
  });

  it("does not call a goal spent past its target funded", () => {
    renderRow(overspentGoal);
    expect(
      screen.queryByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeNull();
  });

  it("shows an overspent goal's label in the warning colour", () => {
    renderRow(overspentGoal);
    expect(
      screen
        .getByText(SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel)
        .classList.contains("text-amber-700"),
    ).toBe(true);
  });

  it("fills an overspent goal's bar in the warning colour", () => {
    renderRow(overspentGoal);
    expect(
      screen.getByRole("progressbar").classList.contains("bg-amber-500"),
    ).toBe(true);
  });
});
