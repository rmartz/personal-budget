import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { GoalProgress } from "@/lib/goal-progress";

import { GOAL_PURCHASE_SUMMARY_COPY as COPY } from "./copy";
import { GoalPurchaseSummary } from "./GoalPurchaseSummary";

afterEach(cleanup);

function makeProgress(overrides: Partial<GoalProgress> = {}): GoalProgress {
  return {
    coveredAmount: 1200,
    fundedAvailable: 474.5,
    isFullyFunded: false,
    leftToFund: 1800,
    leftToSpend: 0,
    spentAmount: 725.5,
    ...overrides,
  };
}

function figure(label: string): string | undefined {
  return screen.getByText(label).nextElementSibling?.textContent ?? undefined;
}

describe("GoalPurchaseSummary", () => {
  it("shows what has been spent", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{}}
        progress={makeProgress()}
        purchases={[]}
      />,
    );
    expect(figure(COPY.spentLabel)).toBe("$725.50");
  });

  it("shows what is still funded", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{}}
        progress={makeProgress()}
        purchases={[]}
      />,
    );
    expect(figure(COPY.fundedLabel)).toBe("$474.50");
  });

  it("shows what is left to fund", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{}}
        progress={makeProgress()}
        purchases={[]}
      />,
    );
    expect(figure(COPY.leftToFundLabel)).toBe("$1,800.00");
  });

  it("says when nothing has been spent", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{}}
        progress={makeProgress()}
        purchases={[]}
      />,
    );
    expect(screen.getByText(COPY.emptyPurchases)).toBeDefined();
  });

  it("lists each purchase with its day and amount", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{}}
        progress={makeProgress()}
        purchases={[
          { id: "p1", amount: 640, date: "2026-03-09", transactionId: "t1" },
        ]}
      />,
    );
    expect(screen.getByRole("listitem").textContent).toBe("Mar 9, 2026$640.00");
  });

  it("marks a purchase with no ledger expense", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{}}
        progress={makeProgress()}
        purchases={[{ id: "p1", amount: 640, date: "2026-03-09" }]}
      />,
    );
    expect(screen.getByRole("listitem").textContent).toBe(
      `${COPY.unlinkedPurchase("Mar 9, 2026")}$640.00`,
    );
  });
});

describe("GoalPurchaseSummary — purchase notes", () => {
  it("shows the note of each purchase's ledger expense", () => {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={10000}
        purchaseNotes={{ t1: "Airfare" }}
        progress={makeProgress()}
        purchases={[
          { id: "p1", amount: 640, date: "2026-03-09", transactionId: "t1" },
        ]}
      />,
    );
    expect(screen.getByText("Airfare")).toBeDefined();
  });
});

describe("GoalPurchaseSummary — still funded beyond the ledger's cash", () => {
  function renderWithCash(ledgerCashBalance: number) {
    render(
      <GoalPurchaseSummary
        ledgerCashBalance={ledgerCashBalance}
        purchaseNotes={{}}
        progress={makeProgress({ fundedAvailable: 474.5 })}
        purchases={[]}
      />,
    );
  }

  it("explains a still-funded amount larger than the cash", () => {
    renderWithCash(100);
    expect(screen.getByText(COPY.fundedBeyondCash("$100.00"))).toBeDefined();
  });

  it("adds nothing when the cash covers what is still funded", () => {
    renderWithCash(474.5);
    expect(screen.queryByText(COPY.fundedBeyondCash("$474.50"))).toBeNull();
  });

  it("counts an overspent ledger as having no cash", () => {
    renderWithCash(-50);
    expect(screen.getByText(COPY.fundedBeyondCash("$0.00"))).toBeDefined();
  });
});
