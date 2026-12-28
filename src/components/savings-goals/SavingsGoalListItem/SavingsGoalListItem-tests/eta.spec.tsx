import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_ETA_COPY } from "@/components/goals/copy";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { monthYearFormatter } from "@/lib/formatters";
import type { GoalOwnEta } from "@/lib/goal-own-eta";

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

function renderRow(eta: GoalOwnEta, goal = makeSavingsGoal()) {
  return render(
    <table>
      <tbody>
        <SavingsGoalListItemView
          swipe={CLOSED_SWIPE}
          eta={eta}
          goal={goal}
          deleteDialogOpen={false}
          rank={1}
          onDeleteDialogOpenChange={vi.fn()}
          onDeleteMenuClick={vi.fn()}
          onDeleteConfirm={vi.fn()}
          onEdit={vi.fn().mockResolvedValue(undefined)}
        />
      </tbody>
    </table>,
  );
}

const MARCH = new Date(2027, 2, 1);

describe("A goal row's ETA (#1067)", () => {
  it("shows the ETA in both layouts: under the progress, and under the name", () => {
    const { container } = renderRow({ kind: "eta", date: MARCH });
    expect(container.querySelectorAll("[data-goal-eta]")).toHaveLength(2);
  });

  it("shows the month under the name in a narrow card", () => {
    const { container } = renderRow({ kind: "eta", date: MARCH });
    expect(
      container.querySelector("[data-goal-narrow-details] [data-goal-eta]")
        ?.textContent,
    ).toContain(monthYearFormatter.format(MARCH));
  });

  it("shows a dash when the budgets take every deposit", () => {
    const { container } = renderRow({ kind: "no-rate" });
    expect(container.querySelector("[data-goal-eta]")?.textContent).toContain(
      GOAL_ETA_COPY.placeholder,
    );
  });

  it("shows no ETA on a funded goal", () => {
    const { container } = renderRow(
      { kind: "funded" },
      makeSavingsGoal({ fundedAmount: 5000 }),
    );
    expect(container.querySelector("[data-goal-eta]")).toBeNull();
  });
});
