import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BUDGET_LIST_ITEM_COPY } from "@/components/budgets/BudgetListItem";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

/** A Budget, or a Bill with `bill`, stored ahead of the next by `priority`. */
function makeBudget(
  name: string,
  priority: number,
  overrides: Partial<FundedBudget>,
): FundedBudget {
  return {
    closedPeriods: [],
    fundedAmount: 300,
    id: name,
    ledgerId: "ledger-1",
    name,
    owedAmount: 0,
    priority,
    purchases: [],
    refills: true,
    ...overrides,
  };
}

// Stored from the cheapest to the costliest, the reverse of how they list.
const items = [
  makeBudget("Coffee", 1, { monthlyAmount: 60 }),
  makeBudget("Groceries", 2, {
    cadence: { anchorOn: "2027-01-01", every: 1, unit: "week" },
    periodAmount: 100,
  }),
  makeBudget("Water", 3, {
    bill: { nextDueOn: "2027-01-15" },
    cadence: { anchorOn: "2027-01-15", every: 3, unit: "month" },
    periodAmount: 90,
  }),
  makeBudget("Rent", 4, {
    bill: { nextDueOn: "2027-01-15" },
    cadence: { anchorOn: "2027-01-15", every: 1, unit: "month" },
    periodAmount: 1800,
  }),
];

function renderList(lists: "bills" | "budgets", shown = items) {
  const element = (budgets: FundedBudget[]) => (
    <SavingsGoalListView
      budgets={{
        items: budgets,
        onEdit: vi.fn(),
        spent: { Coffee: 120 },
        spentThisMonth: { Coffee: 20 },
      }}
      goals={[]}
      lists={lists}
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onReorder={vi.fn()}
    />
  );
  const { rerender } = render(element(shown));
  return (budgets: FundedBudget[]) => {
    rerender(element(budgets));
  };
}

const rows = () => screen.getAllByRole<HTMLTableRowElement>("row").slice(1);
const named = (...names: string[]) =>
  names.map((name) => `${BUDGET_LIST_ITEM_COPY.screenReaderPrefix}${name}`);
const shownNames = () =>
  rows().map((row) => row.cells[0]?.querySelector("span")?.textContent);

describe("SavingsGoalListView — Bills and Budgets by monthly cost (#1446)", () => {
  // With no Bill facts here, a Bill shows in a budget's row.
  it.each([
    ["budgets", ["Groceries", "Coffee"]],
    ["bills", ["Rent", "Water"]],
  ] as const)("lists the %s the costliest first", (lists, names) => {
    renderList(lists);
    expect(shownNames()).toEqual(named(...names));
  });

  it("moves a row once its amount changes", () => {
    const show = renderList("budgets");
    show(
      items.map((item) =>
        item.id === "Coffee" ? { ...item, monthlyAmount: 900 } : item,
      ),
    );
    expect(shownNames()).toEqual(named("Coffee", "Groceries"));
  });

  it.each(["budgets", "bills"] as const)(
    "has no way to reorder the %s",
    (lists) => {
      renderList(lists);
      expect(screen.queryByText(SAVINGS_GOAL_LIST_COPY.columnReorder)).toBe(
        null,
      );
      expect(screen.queryByText(SAVINGS_GOAL_LIST_COPY.columnPriority)).toBe(
        null,
      );
      expect(document.querySelector("[data-reorder-handle]")).toBeNull();
      expect(document.body.textContent).not.toContain(
        SAVINGS_GOAL_LIST_COPY.dragInstructions,
      );
    },
  );

  it("shows a budget's row with what it can spend", () => {
    renderList("budgets");
    // $300 funded, none of it this month, less $120 spent.
    expect(screen.getByText("$180.00")).toBeDefined();
  });
});
