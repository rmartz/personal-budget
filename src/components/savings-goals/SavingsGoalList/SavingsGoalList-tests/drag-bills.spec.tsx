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
import { reorderedPriorities } from "@/lib/goal-reorder";

beforeEach(stubRowPlaces);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SavingsGoalListView — dragging around Bills not listed (#1346)", () => {
  const bill: FundedBudget["bill"] = { nextDueOn: "2027-01-15" };

  /** Budgets and Bills in one order; the Bills are on the other tab. */
  function renderBudgets(items: FundedBudget[]) {
    const onReorder = vi
      .fn<(id: string, order: readonly string[]) => Promise<void>>()
      .mockResolvedValue(undefined);
    renderWideLayout(
      <SavingsGoalListView
        budgets={{ items, onEdit: vi.fn(), spent: {}, spentThisMonth: {} }}
        goals={[]}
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

  it("keeps the Bills in their stored order, not by cost (#1446)", async () => {
    const makeBill = (id: string, priority: number, periodAmount: number) => ({
      ...makeBudget(id, id, priority),
      bill,
      cadence: { anchorOn: "2027-01-15", every: 1, unit: "month" } as const,
      monthlyAmount: undefined,
      periodAmount,
    });
    const items = [
      makeBill("phone", 1, 60),
      makeBudget("food", "Food", 2),
      makeBill("rent", 3, 900),
      makeBudget("fuel", "Fuel", 4),
    ];
    const { onReorder } = renderBudgets(items);
    await dragWithKeys("Fuel", -1);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledOnce();
    });
    // What the move saves: nothing, if the Bills weren't in stored order.
    const [movedId, order] = onReorder.mock.calls[0] ?? [];
    expect(reorderedPriorities(items, movedId ?? "", order ?? [])).toEqual(
      new Map([
        ["phone", 1],
        ["fuel", 2],
        ["food", 3],
        ["rent", 4],
      ]),
    );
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

  it("numbers the budgets from 1", () => {
    renderBudgets([
      makeBudget("food", "Food", 1),
      { ...makeBudget("rent", "Rent", 2), bill },
      makeBudget("fuel", "Fuel", 3),
    ]);
    expect(
      screen
        .getAllByRole("row")
        .slice(1)
        .map(({ textContent }) => /\d/.exec(textContent)?.[0]),
    ).toEqual(["1", "2"]);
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
