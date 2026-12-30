import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_OVERSPENT_BAR_COPY } from "@/components/goals/copy";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Silverthorne Ski Trip",
    targetAmount: 3000,
    fundedAmount: 1200,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const overspentGoal = makeGoal({
  fundedAmount: 7228.96,
  owedAmount: 0,
  purchases: [
    { id: "p1", amount: 5025.31, date: "2026-11-24" },
    { id: "p2", amount: 2203.65, date: "2026-12-16" },
  ],
});

// The row's progress shows twice, in its wide cell and under the name for a
// narrow card (#1262): this reads the wide one.
function progress() {
  const cell = document.querySelector<HTMLElement>("[data-goal-progress]");
  if (cell === null) throw new Error("No progress cell");
  return within(cell);
}

function renderRow(goal: FundedGoal, deleteDialogOpen = false) {
  render(
    <table>
      <tbody>
        <SavingsGoalListItemView
          swipe={CLOSED_SWIPE}
          goal={goal}
          deleteDialogOpen={deleteDialogOpen}
          rank={1}
          onDeleteDialogOpenChange={vi.fn()}
          onDeleteMenuClick={vi.fn()}
          onDeleteConfirm={vi.fn()}
          onEdit={vi.fn()}
        />
      </tbody>
    </table>,
  );
}

describe("SavingsGoalListItemView — standing", () => {
  it("shows the funded percentage while still funding", () => {
    renderRow(makeGoal());
    expect(progress().getByText("40%")).toBeDefined();
  });

  it("says a goal funded to its target is funded", () => {
    renderRow(makeGoal({ fundedAmount: 3000 }));
    expect(
      progress().getByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeDefined();
  });

  it("says a goal spent past its target is overspent", () => {
    renderRow(overspentGoal);
    expect(
      progress().getByText(SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel),
    ).toBeDefined();
  });

  it("does not call a goal spent past its target funded", () => {
    renderRow(overspentGoal);
    expect(
      progress().queryByText(SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel),
    ).toBeNull();
  });

  it("shows an overspent goal's label in the warning colour", () => {
    renderRow(overspentGoal);
    expect(
      progress()
        .getByText(SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel)
        .parentElement?.classList.contains("text-amber-700"),
    ).toBe(true);
  });

  it("draws a funded overspent goal's spending past its target in blue", () => {
    renderRow(overspentGoal);
    expect(progress().queryByTestId("bar-overspent")).toBeNull();
  });

  it("explains an overspent goal's bar on its label", () => {
    renderRow(overspentGoal);
    expect(progress().getByText(GOAL_OVERSPENT_BAR_COPY.hint)).toBeDefined();
  });
});

describe("SavingsGoalListItemView — over target and spent ahead", () => {
  it("draws its spending ahead of funding in light amber", () => {
    renderRow(
      makeGoal({
        fundedAmount: 400,
        owedAmount: 1100,
        purchases: [
          { amount: 1500, date: "2026-03-09", id: "p1", transactionId: "t1" },
        ],
        targetAmount: 1000,
      }),
    );
    expect(
      progress().getByTestId("bar-owed").classList.contains("bg-amber-400"),
    ).toBe(true);
  });

  it("labels the goal overspent, in the warning colour", () => {
    renderRow(
      makeGoal({
        fundedAmount: 400,
        owedAmount: 1100,
        purchases: [
          { amount: 1500, date: "2026-03-09", id: "p1", transactionId: "t1" },
        ],
        targetAmount: 1000,
      }),
    );
    expect(
      progress().getByText(SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel),
    ).toBeDefined();
  });
});

describe("SavingsGoalListItemView — deleting an owed goal", () => {
  const owedGoal = makeGoal({
    fundedAmount: 400,
    owedAmount: 600,
    purchases: [{ id: "p1", amount: 1000, date: "2026-03-09" }],
  });

  it("says how far it was spent ahead, in place of the unspent-funding description", () => {
    renderRow(owedGoal, true);
    // Matched exactly: the description is this text alone.
    expect(
      screen.getByText(
        SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmOwed("$600.00"),
      ),
    ).toBeDefined();
  });

  it("says nothing of a debt for a goal that owes none", () => {
    renderRow(makeGoal(), true);
    // Matched exactly: the description is this sentence alone.
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmDescription),
    ).toBeDefined();
  });
});
