import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAGE_BREADCRUMB_COPY } from "@/components/breadcrumb/PageBreadcrumb";
import { GOAL_PURCHASE_VIEW_COPY } from "@/components/goal-purchase/copy";
import { GoalPurchaseView } from "@/components/goal-purchase/GoalPurchaseView";
import {
  makeGoal,
  referenceDate,
} from "@/components/goal-purchase/GoalPurchaseView/GoalPurchaseView-tests/fixtures";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

describe("GoalPurchaseView — header", () => {
  it("shows the page description", () => {
    render(
      <GoalPurchaseView
        eta={{ kind: "no-history" }}
        fundingEntries={[]}
        ledgerHref="/ledgers/ledger-1"
        goal={makeGoal()}
        ledgerCashBalance={10000}
        ledgerSpend={makeSpendLedger(10000, 0)}
        ledgerName="Tech Fund"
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
      />,
    );
    expect(screen.getByText(GOAL_PURCHASE_VIEW_COPY.tagline)).toBeDefined();
  });

  it("links back to /goals", () => {
    render(
      <GoalPurchaseView
        eta={{ kind: "no-history" }}
        fundingEntries={[]}
        ledgerHref="/ledgers/ledger-1"
        goal={makeGoal()}
        ledgerCashBalance={10000}
        ledgerSpend={makeSpendLedger(10000, 0)}
        ledgerName="Tech Fund"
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
      />,
    );
    const link = screen.getByRole("link", {
      name: PAGE_BREADCRUMB_COPY.backLabel(
        GOAL_PURCHASE_VIEW_COPY.breadcrumbParent,
      ),
    });
    expect(link.getAttribute("href")).toBe("/goals");
  });

  it("links a closed goal back to Closed Goals", () => {
    render(
      <GoalPurchaseView
        eta={{ kind: "no-history" }}
        fundingEntries={[]}
        ledgerHref="/ledgers/ledger-1"
        goal={makeGoal({ closedAt: "2026-03-05" })}
        ledgerCashBalance={10000}
        ledgerSpend={makeSpendLedger(10000, 0)}
        ledgerName="Tech Fund"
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
      />,
    );
    const link = screen.getByRole("link", {
      name: PAGE_BREADCRUMB_COPY.backLabel(
        GOAL_PURCHASE_VIEW_COPY.breadcrumbParent,
      ),
    });
    expect(link.getAttribute("href")).toBe("/goals?status=closed");
  });

  it("ends the breadcrumb with the goal's name", () => {
    render(
      <GoalPurchaseView
        eta={{ kind: "no-history" }}
        fundingEntries={[]}
        ledgerHref="/ledgers/ledger-1"
        goal={makeGoal({ name: "New Laptop" })}
        ledgerCashBalance={10000}
        ledgerSpend={makeSpendLedger(10000, 0)}
        ledgerName="Tech Fund"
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
      />,
    );
    const nav = screen.getByRole("navigation", {
      name: PAGE_BREADCRUMB_COPY.navLabel,
    });
    expect(nav.textContent).toBe(
      `${PAGE_BREADCRUMB_COPY.dashboard} / ${GOAL_PURCHASE_VIEW_COPY.breadcrumbParent} / New Laptop`,
    );
  });

  describe("renders the goal name in the header", () => {
    it("shows the goal name as the heading", () => {
      render(
        <GoalPurchaseView
          eta={{ kind: "no-history" }}
          fundingEntries={[]}
          ledgerHref="/ledgers/ledger-1"
          goal={makeGoal({ name: "New Laptop" })}
          ledgerCashBalance={10000}
          ledgerSpend={makeSpendLedger(10000, 0)}
          ledgerName="Tech Fund"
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
        />,
      );
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "New Laptop",
      );
    });
  });

  describe("renders the ledger name and target in the summary line", () => {
    it("shows the target in the summary line", () => {
      render(
        <GoalPurchaseView
          eta={{ kind: "no-history" }}
          fundingEntries={[]}
          ledgerHref="/ledgers/ledger-1"
          goal={makeGoal({ targetAmount: 10000 })}
          ledgerCashBalance={20000}
          ledgerSpend={makeSpendLedger(20000, 0)}
          ledgerName="Primary"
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
        />,
      );
      expect(
        screen.getByText(
          GOAL_PURCHASE_VIEW_COPY.targetSummary({ target: "$10,000.00" }),
          { exact: false },
        ),
      ).toBeDefined();
    });
  });
});
