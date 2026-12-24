import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  GOAL_FUNDING_HISTORY_COPY,
  GOAL_OVERVIEW_COPY,
  GOAL_PURCHASE_VIEW_COPY,
} from "@/components/goal-purchase/copy";
import {
  GoalPurchaseView,
  type GoalPurchaseViewProps,
} from "@/components/goal-purchase/GoalPurchaseView";
import {
  makeGoal,
  referenceDate,
} from "@/components/goal-purchase/GoalPurchaseView/GoalPurchaseView-tests/fixtures";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

function renderView(overrides: Partial<GoalPurchaseViewProps> = {}) {
  render(
    <GoalPurchaseView
      eta={{ kind: "eta", date: new Date(2027, 5, 1) }}
      fundingEntries={[]}
      goal={makeGoal()}
      ledgerCashBalance={5000}
      ledgerHref="/ledgers/emergency-fund"
      ledgerSpend={makeSpendLedger(5000)}
      ledgerName="Emergency Fund"
      ledgers={[]}
      purchaseEntries={{}}
      budgetInflows={[]}
      inflows={[]}
      monthlyAllocation={500}
      referenceDate={referenceDate}
      siblingGoals={[]}
      onClose={vi.fn()}
      onDeletePurchase={vi.fn()}
      onEditGoal={vi.fn()}
      onEditPurchase={vi.fn()}
      onReopen={vi.fn()}
      onSubmit={vi.fn()}
      {...overrides}
    />,
  );
}

describe("GoalPurchaseView — the goal's own page", () => {
  it("links the ledger's name to its page", () => {
    renderView();
    expect(
      screen.getByRole("link", { name: "Emergency Fund" }).getAttribute("href"),
    ).toBe("/ledgers/emergency-fund");
  });

  it("offers to fund an open goal", () => {
    const onFund = vi.fn();
    renderView({ onFund });
    fireEvent.click(
      screen.getByRole("button", { name: GOAL_PURCHASE_VIEW_COPY.fundButton }),
    );
    expect(onFund).toHaveBeenCalledOnce();
  });

  it("offers no funding while the page can't take a deposit", () => {
    // The page leaves out onFund while a moved goal's new ledger loads.
    renderView();
    expect(
      screen.queryByRole("button", {
        name: GOAL_PURCHASE_VIEW_COPY.fundButton,
      }),
    ).toBeNull();
  });

  it("offers no funding for a goal with nothing left to fund", () => {
    renderView({
      goal: makeGoal({ fundedAmount: 5000, targetAmount: 5000 }),
      onFund: vi.fn(),
    });
    expect(
      screen.queryByRole("button", {
        name: GOAL_PURCHASE_VIEW_COPY.fundButton,
      }),
    ).toBeNull();
  });

  it("offers no funding for a closed goal", () => {
    renderView({
      goal: makeGoal({ closedAt: "2026-03-09" }),
      onFund: vi.fn(),
    });
    expect(
      screen.queryByRole("button", {
        name: GOAL_PURCHASE_VIEW_COPY.fundButton,
      }),
    ).toBeNull();
  });

  it("shows when the goal is expected to be funded", () => {
    renderView();
    expect(
      screen.getByText(GOAL_OVERVIEW_COPY.eta({ month: "Jun 2027" })),
    ).toBeDefined();
  });

  it("shows the goal's own funding history", () => {
    renderView({
      fundingEntries: [{ amount: 450, date: "2026-02-01", kind: "share" }],
    });
    expect(screen.getByText(GOAL_FUNDING_HISTORY_COPY.share)).toBeDefined();
  });
});
