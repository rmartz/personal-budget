import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { toast } from "sonner";

import {
  SAVINGS_GOAL_LIST_COPY,
  SAVINGS_GOAL_LIST_ITEM_COPY,
} from "@/components/savings-goals/copy";
import { renderWideLayout } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import {
  dragWithKeys,
  handle,
  makeBudget,
  makeGoal,
  stubRowPlaces,
} from "@/components/savings-goals/SavingsGoalList/SavingsGoalList-tests/drag-helpers";

beforeEach(stubRowPlaces);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

const goals = [
  makeGoal("trip", "Trip", 3),
  makeGoal("roof", "Roof", 4),
  makeGoal("car", "Car", 5),
];
const budgets = [makeBudget("food", "Food", 1), makeBudget("fuel", "Fuel", 2)];

function renderList(
  onReorder: (id: string, order: readonly string[]) => Promise<void>,
  limit?: number,
) {
  renderWideLayout(
    <SavingsGoalListView
      goals={goals}
      budgets={
        limit === undefined
          ? { items: budgets, spent: {}, spentThisMonth: {}, onEdit: vi.fn() }
          : undefined
      }
      limit={limit}
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onReorder={onReorder}
    />,
  );
}

/** A save the test settles by hand. */
function makePendingSave() {
  let settle: { resolve: () => void; reject: (error: Error) => void } = {
    resolve: () => undefined,
    reject: () => undefined,
  };
  const onReorder = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        settle = { resolve, reject };
      }),
  );
  return {
    onReorder,
    resolve: () => {
      settle.resolve();
    },
    reject: (error: Error) => {
      settle.reject(error);
    },
  };
}

describe("SavingsGoalListView — dragging (#1171)", () => {
  it("gives each row a drag handle", () => {
    renderList(vi.fn().mockResolvedValue(undefined));
    expect(handle("Roof")).toBeDefined();
  });

  it("saves a goal dragged down with the keyboard as its group's new order", async () => {
    const onReorder = vi.fn().mockResolvedValue(undefined);
    renderList(onReorder);
    await dragWithKeys("Trip", 2);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith("trip", ["roof", "car", "trip"]);
    });
  });

  it("saves a budget dragged within the budgets", async () => {
    const onReorder = vi.fn().mockResolvedValue(undefined);
    renderList(onReorder);
    await dragWithKeys("Fuel", -1);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith("fuel", ["fuel", "food"]);
    });
  });

  it("never drags a budget into the goals (#1064)", async () => {
    const onReorder = vi.fn().mockResolvedValue(undefined);
    renderList(onReorder);
    await dragWithKeys("Fuel", 2);
    await waitFor(() => {
      expect(onReorder).not.toHaveBeenCalledWith(
        "fuel",
        expect.arrayContaining(["trip"]),
      );
    });
  });

  it("keeps the goals hidden past the limit after the shown ones", async () => {
    const onReorder = vi.fn().mockResolvedValue(undefined);
    renderList(onReorder, 2);
    await dragWithKeys("Trip", 1);
    await waitFor(() => {
      expect(onReorder).toHaveBeenCalledWith("trip", ["roof", "trip", "car"]);
    });
  });

  it("shows the dropped order while it saves", async () => {
    const save = makePendingSave();
    renderList(save.onReorder);
    await dragWithKeys("Trip", 2);
    const names = screen.getAllByRole("rowgroup")[2]?.querySelectorAll("a");
    expect([...(names ?? [])].map((link) => link.textContent)).toEqual([
      "Roof",
      "Car",
      "Trip",
    ]);
  });

  it("sends no second move while one saves (#864)", async () => {
    const save = makePendingSave();
    renderList(save.onReorder);
    await dragWithKeys("Trip", 1);
    await dragWithKeys("Car", -1);
    expect(save.onReorder).toHaveBeenCalledOnce();
  });

  it("shows the reorder-failed toast when the move is refused", async () => {
    const save = makePendingSave();
    renderList(save.onReorder);
    await dragWithKeys("Trip", 1);
    await act(async () => {
      save.reject(new Error("refused"));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        SAVINGS_GOAL_LIST_COPY.reorderFailedToast,
      );
    });
  });

  it("returns the rows to their stored order when the move is refused", async () => {
    const save = makePendingSave();
    renderList(save.onReorder);
    await dragWithKeys("Trip", 2);
    await act(async () => {
      save.reject(new Error("refused"));
      await Promise.resolve();
    });
    await waitFor(() => {
      const names = screen.getAllByRole("rowgroup")[2]?.querySelectorAll("a");
      expect([...(names ?? [])].map((link) => link.textContent)).toEqual([
        "Trip",
        "Roof",
        "Car",
      ]);
    });
  });
  // A browser blurs a focused element whose row moves in the page; the
  // test DOM doesn't, so each test blurs the handle itself.
  it.each([
    [
      "saves",
      (save: ReturnType<typeof makePendingSave>) => {
        save.resolve();
      },
    ],
    [
      "is refused",
      (save: ReturnType<typeof makePendingSave>) => {
        save.reject(new Error("refused"));
      },
    ],
  ])(
    "hands focus back to the moved row's handle when a keyboard move %s (#857)",
    async (_outcome, settleSave) => {
      const save = makePendingSave();
      renderList(save.onReorder);
      await dragWithKeys("Trip", 1);
      handle("Trip").blur();
      await act(async () => {
        settleSave(save);
        await Promise.resolve();
      });
      await waitFor(() => {
        expect(document.activeElement).toBe(handle("Trip"));
      });
    },
  );

  it("numbers the rows in their new order while the move saves", async () => {
    const save = makePendingSave();
    renderList(save.onReorder);
    await dragWithKeys("Trip", 2);
    const goalRows = screen.getAllByRole("rowgroup")[2]?.querySelectorAll("tr");
    expect(
      [...(goalRows ?? [])].map(
        (row) =>
          `${row.cells[2]?.textContent ?? ""} ${row.cells[1]?.textContent ?? ""}`,
      ),
    ).toEqual([
      `${SAVINGS_GOAL_LIST_ITEM_COPY.screenReaderPrefix}Roof 1`,
      `${SAVINGS_GOAL_LIST_ITEM_COPY.screenReaderPrefix}Car 2`,
      `${SAVINGS_GOAL_LIST_ITEM_COPY.screenReaderPrefix}Trip 3`,
    ]);
  });
});
