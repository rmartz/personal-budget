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
    render(<GoalPurchaseSummary progress={makeProgress()} purchases={[]} />);
    expect(figure(COPY.spentLabel)).toBe("$725.50");
  });

  it("shows what is still funded", () => {
    render(<GoalPurchaseSummary progress={makeProgress()} purchases={[]} />);
    expect(figure(COPY.fundedLabel)).toBe("$474.50");
  });

  it("shows what is left to fund", () => {
    render(<GoalPurchaseSummary progress={makeProgress()} purchases={[]} />);
    expect(figure(COPY.leftToFundLabel)).toBe("$1,800.00");
  });

  it("says when nothing has been spent", () => {
    render(<GoalPurchaseSummary progress={makeProgress()} purchases={[]} />);
    expect(screen.getByText(COPY.emptyPurchases)).toBeDefined();
  });

  it("lists each purchase with its day and amount", () => {
    render(
      <GoalPurchaseSummary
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
        progress={makeProgress()}
        purchases={[{ id: "p1", amount: 640, date: "2026-03-09" }]}
      />,
    );
    expect(screen.getByRole("listitem").textContent).toBe(
      `${COPY.unlinkedPurchase("Mar 9, 2026")}$640.00`,
    );
  });
});
