import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  GOAL_PURCHASE_ROW_COPY,
  GOAL_PURCHASE_SUMMARY_COPY as COPY,
} from "@/components/goal-purchase/copy";
import type { PurchaseEntry } from "@/components/goal-purchase/GoalPurchaseRow";
import { GoalPurchaseSummary } from "@/components/goal-purchase/GoalPurchaseSummary";

afterEach(cleanup);

describe("GoalPurchaseSummary", () => {
  it("says when nothing has been spent", () => {
    render(<GoalPurchaseSummary purchaseEntries={{}} purchases={[]} />);
    expect(screen.getByText(COPY.emptyPurchases)).toBeDefined();
  });

  it("lists each purchase with its day and amount", () => {
    render(
      <GoalPurchaseSummary
        purchaseEntries={{}}
        purchases={[
          { id: "p1", amount: 640, date: "2026-03-09", transactionId: "t1" },
          { id: "p2", amount: 85.5, date: "2026-04-02", transactionId: "t2" },
        ]}
      />,
    );
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["Mar 9, 2026$640.00", "Apr 2, 2026$85.50"]);
  });

  it("shows a single purchase on its own, not as a list", () => {
    render(
      <GoalPurchaseSummary
        purchaseEntries={{}}
        purchases={[
          { id: "p1", amount: 640, date: "2026-03-09", transactionId: "t1" },
        ]}
      />,
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("titles a single purchase in the singular", () => {
    render(
      <GoalPurchaseSummary
        purchaseEntries={{}}
        purchases={[
          { id: "p1", amount: 640, date: "2026-03-09", transactionId: "t1" },
        ]}
      />,
    );
    expect(screen.getByText(COPY.purchaseTitle)).toBeDefined();
  });

  it("marks a purchase with no ledger expense", () => {
    render(
      <GoalPurchaseSummary
        purchaseEntries={{}}
        purchases={[{ id: "p1", amount: 640, date: "2026-03-09" }]}
      />,
    );
    expect(
      screen.getByText(GOAL_PURCHASE_ROW_COPY.unlinkedPurchase("Mar 9, 2026")),
    ).toBeDefined();
  });
});

describe("GoalPurchaseSummary — purchase summaries and notes", () => {
  function renderWithEntry(entry: PurchaseEntry) {
    render(
      <GoalPurchaseSummary
        purchaseEntries={{ t1: entry }}
        purchases={[
          { id: "p1", amount: 640, date: "2026-03-09", transactionId: "t1" },
        ]}
      />,
    );
  }

  it("titles each purchase with its ledger expense's summary", () => {
    renderWithEntry({ description: "Airfare" });
    expect(screen.getByText("Airfare")).toBeDefined();
  });

  it("shows the expense's notes under the title", () => {
    renderWithEntry({ description: "Airfare", notes: "Booking ref QX4T7B" });
    expect(screen.getByText("Booking ref QX4T7B")).toBeDefined();
  });
});
