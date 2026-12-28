import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { renderWideLayout } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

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

describe("SavingsGoalListView — edit actions", () => {
  describe("An edit action on each goal row opens a pre-populated edit dialog", () => {
    it("renders an edit button for each goal row", () => {
      const goals = [
        makeSavingsGoal({ id: "a", name: "Goal A", priority: 1 }),
        makeSavingsGoal({ id: "b", name: "Goal B", priority: 2 }),
      ];
      const onEdit = vi.fn().mockResolvedValue(undefined);
      const onReorder = vi.fn().mockResolvedValue(undefined);
      renderWideLayout(
        <SavingsGoalListView
          goals={goals}
          onDelete={vi.fn()}
          onEdit={onEdit}
          onReorder={onReorder}
        />,
      );
      expect(
        screen.getAllByRole("button", { name: /edit/i }).length,
      ).toBeGreaterThanOrEqual(2);
    });
  });
});

describe("SavingsGoalListView — purchases", () => {
  function renderGoal(fundedAmount: number, spent: number) {
    renderWideLayout(
      <SavingsGoalListView
        goals={[
          makeSavingsGoal({
            targetAmount: 3000,
            fundedAmount,
            owedAmount: Math.max(0, spent - fundedAmount),
            purchases: [
              {
                id: "p1",
                amount: spent,
                date: "2026-03-09",
                transactionId: "t",
              },
            ],
          }),
        ]}
        onDelete={vi.fn()}
        onEdit={vi.fn().mockResolvedValue(undefined)}
        onReorder={vi.fn().mockResolvedValue(undefined)}
      />,
    );
  }

  it("shows the funding, spent or not, as funded", () => {
    renderGoal(900, 640);
    expect(screen.getByText("$900.00")).toBeDefined();
  });

  it("shows only what is funded when more was spent", () => {
    renderGoal(400, 640);
    expect(screen.getByText("$400.00")).toBeDefined();
  });

  it("labels a goal owed for spending beyond its funding", () => {
    renderGoal(400, 640);
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_ITEM_COPY.owedLabel),
    ).toBeDefined();
  });
});

describe("SavingsGoalListView — pinned actions column", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderGoalAboveCashCap() {
    renderWideLayout(
      <SavingsGoalListView
        goals={[makeSavingsGoal({ targetAmount: 5000 })]}
        ledger={{ cashCap: 1000, name: "Vacation" }}
        onDelete={vi.fn()}
        onEdit={vi.fn().mockResolvedValue(undefined)}
        onReorder={vi.fn().mockResolvedValue(undefined)}
      />,
    );
  }

  /** Focuses the warning with its left edge at `warningX` in a 300px table. */
  function focusWarningAt(warningX: number) {
    renderGoalAboveCashCap();
    const warning = screen
      .getByText(GOAL_CASH_CAP_WARNING_COPY.label("$1,000.00"))
      .closest("button");
    const scroller = warning?.closest<HTMLElement>("[data-goals-scroller]");
    if (!warning || !scroller) throw new Error("Expected a warning button");
    vi.spyOn(warning, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: warningX, width: 20 }),
    );
    vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, width: 300 }),
    );
    const row = warning.closest("tr");
    const cell = row?.querySelector("[data-goals-actions-cell]");
    const panel = row?.querySelector("[data-goal-actions]");
    if (!cell || !panel) throw new Error("Expected the row's actions");
    // With a mouse the cell holds only the chevron, and the 96px panel of
    // Edit and ⋯ floats over it.
    Object.defineProperty(cell, "offsetWidth", { value: 32 });
    Object.defineProperty(panel, "offsetWidth", { value: 96 });
    fireEvent.focus(warning);
    return scroller;
  }

  it("scrolls the table until a focused cash cap warning clears the pinned column", () => {
    // The warning's right edge (250) plus the 104px clearance (the 96px
    // panel and its 8px shadow) passes the table's right edge (300) by 54px.
    expect(focusWarningAt(230).scrollLeft).toBe(54);
  });

  it("leaves the table alone when a focused cash cap warning is already clear", () => {
    // 120 + 104 stays inside the table's 300px.
    expect(focusWarningAt(100).scrollLeft).toBe(0);
  });
});

describe("SavingsGoalListView — limit", () => {
  function renderFourGoals(onReorder = vi.fn().mockResolvedValue(undefined)) {
    renderWideLayout(
      <SavingsGoalListView
        goals={[
          makeSavingsGoal({ id: "a", name: "First", priority: 1 }),
          makeSavingsGoal({ id: "b", name: "Second", priority: 2 }),
          makeSavingsGoal({ id: "c", name: "Third", priority: 3 }),
          makeSavingsGoal({ id: "d", name: "Fourth", priority: 4 }),
        ]}
        limit={3}
        onDelete={vi.fn()}
        onEdit={vi.fn().mockResolvedValue(undefined)}
        onReorder={onReorder}
      />,
    );
    return onReorder;
  }

  it("shows the goals up to the limit", () => {
    renderFourGoals();
    expect(screen.getByText("Third")).toBeDefined();
  });

  it("leaves out goals past the limit", () => {
    renderFourGoals();
    expect(screen.queryByText("Fourth")).toBeNull();
  });
});
