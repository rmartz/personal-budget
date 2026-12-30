import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { toast } from "sonner";

import {
  SAVINGS_GOAL_LIST_COPY,
  SAVINGS_GOAL_LIST_ITEM_COPY,
} from "@/components/savings-goals/copy";
import { renderWideLayout } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

const ROW_HEIGHT = 40;

// The test DOM lays nothing out, so give each table row a place by its
// index in the table: dragging finds where a row lands from these. Anything
// else is a tall box holding every row, so nothing needs scrolling.
beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const row = this.closest("tr");
      const rows = [...(row?.closest("table")?.querySelectorAll("tr") ?? [])];
      const top = row === null ? 0 : rows.indexOf(row) * ROW_HEIGHT;
      const height = row === null ? 100 * ROW_HEIGHT : ROW_HEIGHT;
      return {
        bottom: top + height,
        height,
        left: 0,
        right: 600,
        top,
        width: 600,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

const shared = {
  closedPeriods: [],
  fundedAmount: 0,
  ledgerId: "ledger-1",
  owedAmount: 0,
  purchases: [],
  targetAmount: 500,
};

function makeGoal(id: string, name: string, priority: number): FundedGoal {
  return { ...shared, id, name, priority };
}

function makeBudget(id: string, name: string, priority: number): FundedBudget {
  return { ...shared, id, monthlyAmount: 50, name, priority, refills: true };
}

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

function handle(name: string) {
  return screen.getByRole("button", {
    name: SAVINGS_GOAL_LIST_COPY.dragHandleLabel({ name }),
  });
}

/** Lets the drag measure the rows and render the step. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

/** Picks a row up by its handle, moves it `steps` rows, and drops it. */
async function dragWithKeys(name: string, steps: number) {
  const button = handle(name);
  button.focus();
  fireEvent.keyDown(button, { code: "Space", key: " " });
  await settle();
  for (let step = 0; step < Math.abs(steps); step++) {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      code: steps > 0 ? "ArrowDown" : "ArrowUp",
    });
    await settle();
  }
  fireEvent.keyDown(document.activeElement ?? document.body, {
    code: "Space",
    key: " ",
  });
  await settle();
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
