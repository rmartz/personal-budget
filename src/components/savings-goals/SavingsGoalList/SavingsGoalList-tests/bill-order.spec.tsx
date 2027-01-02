import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SAVINGS_GOAL_LIST_COPY as COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import type { Cadence } from "@/lib/schedule";

afterEach(cleanup);

const everyMonths = (every: number): Cadence => ({
  anchorOn: "2027-02-01",
  every,
  unit: "month",
});

function makeBill(
  name: string,
  priority: number,
  periodAmount: number,
  every = 1,
): FundedBudget {
  return makeBillEntry({
    bill: {
      cadence: everyMonths(every),
      id: name,
      name,
      periodAmount,
      priority,
    },
  }).bill;
}

function listOf(items: FundedBudget[]) {
  return (
    <SavingsGoalListView
      budgets={{
        bills: {
          accounts: [],
          cards: [],
          facts: new Map(items.map(({ id }) => [id, makeBillEntry().facts])),
          hintMonth: "2027-01",
          onEdit: vi.fn(),
        },
        items,
        onEdit: vi.fn(),
        spent: {},
        spentThisMonth: {},
      }}
      goals={[]}
      lists="bills"
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onReorder={vi.fn()}
    />
  );
}

/** The listed Bills' names, in the order of their rows. */
const listedNames = (names: string[]) =>
  names.toSorted(
    (a, b) =>
      screen
        .getAllByRole("row")
        .findIndex((row) => row.contains(screen.getByText(a))) -
      screen
        .getAllByRole("row")
        .findIndex((row) => row.contains(screen.getByText(b))),
  );

const NAMES = ["Insurance", "Phone", "Rent"];

// Insurance is $50 a month, and the first by stored priority.
const bills = [
  makeBill("Insurance", 1, 600, 12),
  makeBill("Phone", 2, 60),
  makeBill("Rent", 3, 900),
];

describe("SavingsGoalListView — the order of Bills (#1446)", () => {
  it("lists the highest average monthly cost first, whatever their priority", () => {
    render(listOf(bills));
    expect(listedNames(NAMES)).toEqual(["Rent", "Phone", "Insurance"]);
  });

  it.each([
    ["amount", makeBill("Insurance", 1, 1200, 12)],
    ["repeat", makeBill("Insurance", 1, 600, 6)],
  ])("moves a Bill once its new %s is saved", (_field, edited) => {
    const { rerender } = render(listOf(bills));
    rerender(listOf([edited, ...bills.slice(1)]));
    expect(listedNames(NAMES)).toEqual(["Rent", "Insurance", "Phone"]);
  });

  it("gives Bills no way to reorder them", () => {
    render(listOf(bills));
    expect(
      screen.queryByRole("button", {
        name: COPY.dragHandleLabel({ name: "Rent" }),
      }),
    ).toBeNull();
    expect(screen.queryByText(COPY.columnReorder)).toBeNull();
    expect(screen.queryByText(COPY.columnPriority)).toBeNull();
    expect(screen.queryByText(COPY.dragInstructions)).toBeNull();
  });

  it("has a heading for every cell of a Bill's row", () => {
    render(listOf(bills));
    const [heading, row] = screen.getAllByRole<HTMLTableRowElement>("row");
    // A swiping row ends in an extra cell for its buttons.
    expect(
      [...(row?.cells ?? [])].filter(
        (cell) => cell.getAttribute("aria-hidden") !== "true",
      ).length,
    ).toBe(heading?.cells.length);
  });
});
