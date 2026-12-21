import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_LIST_ITEM_COPY,
  BudgetListItemView,
} from "@/components/budgets/BudgetListItem";
import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeBudget(overrides: Partial<FundedBudget> = {}): FundedBudget {
  return {
    id: "eating-out",
    ledgerId: "ledger-1",
    name: "Eating Out",
    targetAmount: 300,
    priority: 2,
    kind: "multi",
    refills: true,
    createdAt: "2026-01-01",
    closedPeriods: [],
    purchases: [],
    fundedAmount: 500,
    owedAmount: 0,
    ...overrides,
  };
}

function renderRow(
  budget: FundedBudget,
  spentAmount: number,
  cashCap?: number,
) {
  render(
    <table>
      <tbody>
        <BudgetListItemView
          budget={budget}
          cashCap={cashCap}
          spentAmount={spentAmount}
          prevId={undefined}
          nextId={undefined}
          deleteDialogOpen={false}
          editDialogOpen={false}
          onDeleteDialogOpenChange={vi.fn()}
          onEditDialogOpenChange={vi.fn()}
          onDeleteConfirm={vi.fn()}
          onEdit={vi.fn()}
          onReorder={vi.fn()}
        />
      </tbody>
    </table>,
  );
}

describe("BudgetListItemView", () => {
  it("shows what is left", () => {
    renderRow(makeBudget(), 320);
    expect(screen.getByText("$180.00")).toBeDefined();
  });

  it("shows what is left as a share of its amount", () => {
    renderRow(makeBudget(), 320);
    expect(screen.getByText(BUDGET_LIST_ITEM_COPY.leftLabel(60))).toBeDefined();
  });

  it("says when it has spent ahead, without a warning", () => {
    renderRow(makeBudget({ fundedAmount: 300, owedAmount: 25 }), 325);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.spentAheadLabel),
    ).toBeDefined();
  });

  it("names itself a budget to screen readers", () => {
    renderRow(makeBudget(), 0);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.screenReaderPrefix.trim()),
    ).toBeDefined();
  });

  it("shows the cash cap notice when its amount is above the cap", () => {
    renderRow(makeBudget({ targetAmount: 600 }), 0, 500);
    expect(
      screen.getByText(GOAL_CASH_CAP_WARNING_COPY.label("$500.00")),
    ).toBeDefined();
  });
});
