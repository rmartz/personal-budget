import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import { renderWideLayout } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import {
  dragWithKeys,
  makeBudget,
  stubRowPlaces,
} from "@/components/savings-goals/SavingsGoalList/SavingsGoalList-tests/drag-helpers";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

beforeEach(stubRowPlaces);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SavingsGoalListView — dragging around Bills not listed (#1346)", () => {
  const bill: FundedBudget["bill"] = { nextDueOn: "2027-01-15" };

  /** Budgets and Bills in one order; the Bills are on the other tab. */
  function renderBudgets(items: FundedBudget[], lists?: "bills") {
    const onReorder = vi.fn().mockResolvedValue(undefined);
    renderWideLayout(
      <SavingsGoalListView
        budgets={{ items, onEdit: vi.fn(), spent: {}, spentThisMonth: {} }}
        goals={[]}
        lists={lists}
        onDelete={vi.fn()}
        onEdit={vi.fn()}
        onReorder={onReorder}
      />,
    );
    return { onReorder };
  }

  it("saves the whole shared order, the Bills between included", async () => {
    const { onReorder } = renderBudgets([
      makeBudget("food", "Food", 1),
      { ...makeBudget("rent", "Rent", 2), bill },
      makeBudget("fuel", "Fuel", 3),
    ]);
    await dragWithKeys("Fuel", -1);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith("fuel", ["fuel", "food", "rent"]);
    });
  });

  it("puts a budget dropped on the first row ahead of a Bill that shares its priority", async () => {
    const { onReorder } = renderBudgets([
      { ...makeBudget("rent", "Rent", 1), bill },
      makeBudget("food", "Food", 1),
      makeBudget("fuel", "Fuel", 2),
    ]);
    await dragWithKeys("Fuel", -1);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith("fuel", ["fuel", "food", "rent"]);
    });
  });

  it("saves the order of the Bills around the budgets between them", async () => {
    const { onReorder } = renderBudgets(
      [
        { ...makeBudget("rent", "Rent", 1), bill },
        makeBudget("food", "Food", 2),
        { ...makeBudget("phone", "Phone", 3), bill },
      ],
      "bills",
    );
    await dragWithKeys("Rent", 1);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith("rent", ["food", "phone", "rent"]);
    });
  });

  it.each([
    ["the budgets", undefined, ["1", "2"]],
    ["the Bills", "bills" as const, ["1", "2"]],
  ])("numbers %s from 1", (_name, lists, expected) => {
    renderBudgets(
      [
        makeBudget("food", "Food", 1),
        { ...makeBudget("rent", "Rent", 2), bill },
        makeBudget("fuel", "Fuel", 3),
        { ...makeBudget("phone", "Phone", 4), bill },
      ],
      lists,
    );
    expect(
      screen
        .getAllByRole("row")
        .slice(1)
        .map(({ textContent }) => /\d/.exec(textContent)?.[0]),
    ).toEqual(expected);
  });

  it("announces a row's place among the rows listed", async () => {
    renderBudgets([
      { ...makeBudget("rent", "Rent", 1), bill },
      makeBudget("food", "Food", 2),
      makeBudget("fuel", "Fuel", 3),
    ]);
    // The live region keeps only the last announcement, the drop's.
    await dragWithKeys("Fuel", -1);
    await screen.findByText(
      SAVINGS_GOAL_LIST_COPY.announceDropped({
        name: "Fuel",
        place: SAVINGS_GOAL_LIST_COPY.place({ count: 2, position: 1 }),
      }),
    );
  });
});
