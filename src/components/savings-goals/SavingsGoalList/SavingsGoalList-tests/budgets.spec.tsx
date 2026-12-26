import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BUDGET_LIST_ITEM_COPY } from "@/components/budgets/BudgetListItem";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import { renderWideLayout } from "@/components/savings-goals/SavingsGoalList/SavingsGoalList-tests/render-wide-layout";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const shared = {
  ledgerId: "ledger-1",
  targetAmount: 300,
  closedPeriods: [],
  purchases: [],
  fundedAmount: 0,
  owedAmount: 0,
};

const trip: FundedGoal = {
  ...shared,
  id: "trip",
  name: "Trip",
  priority: 1,
};
const roof: FundedGoal = {
  ...shared,
  id: "roof",
  name: "Roof",
  priority: 3,
};
const food: FundedBudget = {
  ...shared,
  id: "food",
  name: "Eating Out",
  priority: 2,
  refills: true,
  monthlyAmount: 60,
  fundedAmount: 300,
};

function renderList() {
  renderWideLayout(
    <SavingsGoalListView
      goals={[roof, trip]}
      budgets={{
        items: [food],
        spent: { food: 120 },
        spentThisMonth: { food: 20 },
        onEdit: vi.fn(),
      }}
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onReorder={vi.fn()}
    />,
  );
}

describe("SavingsGoalListView with budgets", () => {
  it("lists the budgets ahead of every goal (#1064)", () => {
    renderList();
    const names = screen
      .getAllByRole<HTMLTableRowElement>("row")
      .slice(1)
      .map((row) => row.cells[2]?.textContent);
    expect(names).toEqual([
      `${BUDGET_LIST_ITEM_COPY.screenReaderPrefix}Eating Out`,
      `${SAVINGS_GOAL_LIST_ITEM_COPY.screenReaderPrefix}Trip`,
      `${SAVINGS_GOAL_LIST_ITEM_COPY.screenReaderPrefix}Roof`,
    ]);
  });

  it("numbers the budgets and the goals each from 1 (#1064)", () => {
    renderList();
    const ranks = screen
      .getAllByRole<HTMLTableRowElement>("row")
      .slice(1)
      .map((row) => row.cells[1]?.textContent);
    expect(ranks).toEqual(["1", "1", "2"]);
  });

  it("gives the budgets and the goals each their own group", () => {
    renderList();
    const groups = screen.getAllByRole("rowgroup").slice(1);
    expect(groups.map((group) => group.querySelectorAll("tr").length)).toEqual([
      1, 2,
    ]);
  });

  it("shows a budget's row with what it can spend", () => {
    renderList();
    // $300 funded, none of it this month, less $120 spent.
    expect(screen.getByText("$180.00")).toBeDefined();
  });
});
