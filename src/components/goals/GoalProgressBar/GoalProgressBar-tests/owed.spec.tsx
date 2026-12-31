import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  GOAL_BAR_COPY,
  GOAL_CARD_COPY,
  GOAL_OVERSPENT_BAR_COPY,
  GOAL_OWED_COPY,
} from "@/components/goals/copy";
import { GoalProgressBar } from "@/components/goals/GoalProgressBar";
import { computeGoalProgress } from "@/lib/goal-progress";

afterEach(cleanup);

describe("GoalProgressBar — owed", () => {
  // Bought for $1,000 in the ledger with $400 funded so far.
  function renderOwed(spentAmount = 1000, fundedAmount = 400) {
    render(
      <GoalProgressBar
        progress={computeGoalProgress({
          fundedAmount,
          owedAmount: spentAmount - fundedAmount,
          purchases: [
            {
              amount: spentAmount,
              date: "2026-03-09",
              id: "p1",
              transactionId: "t1",
            },
          ],
          targetAmount: 1000,
        })}
        targetAmount={1000}
      />,
    );
  }

  it("says how much was spent ahead of funding, and how far to target", () => {
    // Bought for $600 on a $1,000 target with $100 funded: $400 to target.
    renderOwed(600, 100);
    expect(
      screen.getByText(
        GOAL_CARD_COPY.spentAheadToTargetLabel({
          ahead: "$500.00",
          toTarget: "$400.00",
        }),
      ),
    ).toBeDefined();
  });

  it("says only how much was spent ahead once spending reaches the target", () => {
    renderOwed();
    expect(
      screen.getByText(GOAL_CARD_COPY.spentAheadLabel("$600.00")),
    ).toBeDefined();
  });

  it("explains how later deposits fill its funding", () => {
    renderOwed();
    expect(screen.getByText(GOAL_OWED_COPY.hint)).toBeDefined();
  });

  it("has nothing available once spending passed its funding", () => {
    renderOwed();
    expect(screen.getByText("$0.00")).toBeDefined();
  });

  it("leaves the spent key out, as only part of its spending is pale", () => {
    renderOwed();
    expect(
      screen.queryByText(GOAL_CARD_COPY.spentLabel({ spent: "$400.00" })),
    ).toBeNull();
  });

  it("does not say it reached its funding target", () => {
    renderOwed();
    expect(screen.queryByText(GOAL_CARD_COPY.fullySpent)).toBeNull();
  });

  it("still says how far it is over target once it is", () => {
    renderOwed(1500);
    expect(
      screen.getByText(GOAL_CARD_COPY.overTargetLabel("$500.00")),
    ).toBeDefined();
  });

  it("does not explain the bar as overspent once past its target", () => {
    renderOwed(1500);
    expect(screen.queryByText(GOAL_OVERSPENT_BAR_COPY.hint)).toBeNull();
  });

  it("reads out each part of the bar", () => {
    renderOwed();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      [
        GOAL_BAR_COPY.spent({ amount: "$400.00" }),
        GOAL_BAR_COPY.owed("$600.00"),
      ].join(", "),
    );
  });

  it("reads out each part of the bar past the target, and how far over", () => {
    renderOwed(1500);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      [
        GOAL_BAR_COPY.spent({ amount: "$400.00" }),
        GOAL_BAR_COPY.owed("$600.00"),
        GOAL_BAR_COPY.owedPastTarget("$500.00"),
        GOAL_BAR_COPY.overTarget("$500.00"),
      ].join(", "),
    );
  });

  it("draws spending ahead of funding to the target, then past it", () => {
    renderOwed(1500);
    expect([
      screen.getByTestId("bar-owed").style.width,
      screen.getByTestId("bar-overspent").style.width,
    ]).toEqual(["40%", "33.33333333333333%"]);
  });

  it("runs funding past the target and draws only the rest as over target", () => {
    // Funded $1,200 of $1,500 spent on a $1,000 target.
    renderOwed(1500, 1200);
    expect([
      screen.queryByTestId("bar-owed"),
      screen.getByTestId("bar-overspent").style.width,
    ]).toEqual([null, "20%"]);
  });

  it("draws spending ahead of funding in light amber", () => {
    renderOwed();
    expect(
      screen.getByTestId("bar-owed").classList.contains("bg-amber-400"),
    ).toBe(true);
  });
});
