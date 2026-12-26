import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

stubSwipeActionsWidth(160);
afterEach(cleanup);

const shared = {
  ledgerId: "ledger-1",
  targetAmount: 300,
  closedPeriods: [],
  purchases: [],
  fundedAmount: 0,
  owedAmount: 0,
};

const trip: FundedGoal = { ...shared, id: "trip", name: "Trip", priority: 1 };
const food: FundedBudget = {
  ...shared,
  id: "food",
  name: "Eating Out",
  priority: 2,
  refills: true,
  monthlyAmount: 60,
};

function swipeOpen(name: string) {
  const cell = screen.getByText(name);
  const at = (x: number) => ({
    clientX: x,
    clientY: 40,
    pointerId: 1,
    pointerType: "touch",
  });
  fireEvent.pointerDown(cell, at(300));
  fireEvent.pointerMove(cell, at(250));
  fireEvent.pointerMove(cell, at(120));
  fireEvent.pointerUp(cell, at(120));
}

const offsetOf = (name: string) =>
  screen
    .getByText(name)
    .closest<HTMLElement>("[data-swipe-row]")
    ?.style.getPropertyValue("--swipe-offset");

describe("SavingsGoalListView — swiping", () => {
  it("keeps one row open at a time, across budgets and goals", () => {
    render(
      <SavingsGoalListView
        goals={[trip]}
        budgets={{
          items: [food],
          spent: {},
          spentThisMonth: {},
          onEdit: vi.fn(),
        }}
        onDelete={vi.fn()}
        onEdit={vi.fn()}
        onReorder={vi.fn()}
      />,
    );
    swipeOpen("Eating Out");
    expect(offsetOf("Eating Out")).toBe("-160px");
    swipeOpen("Trip");
    expect(offsetOf("Trip")).toBe("-160px");
    expect(offsetOf("Eating Out")).toBe("0px");
  });
});
