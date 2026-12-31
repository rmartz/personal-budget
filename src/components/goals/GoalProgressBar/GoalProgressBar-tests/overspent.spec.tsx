import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  GOAL_CARD_COPY,
  GOAL_OVERSPENT_BAR_COPY,
} from "@/components/goals/copy";
import { GoalProgressBar } from "@/components/goals/GoalProgressBar";
import {
  type BarFigures,
  makeBarProps,
} from "@/components/goals/GoalProgressBar/GoalProgressBar-tests/fixtures";

afterEach(cleanup);

function renderBar(figures: BarFigures) {
  return render(<GoalProgressBar {...makeBarProps(figures)} />);
}

describe("GoalProgressBar — overspent", () => {
  const overspent = {
    fundedAmount: 7228.96,
    spentAmount: 7228.96,
    targetAmount: 3000,
  };

  it("says how far the goal is over its target", () => {
    renderBar(overspent);
    expect(
      screen.getByText(GOAL_CARD_COPY.overTargetLabel("$4,228.96")),
    ).toBeDefined();
  });

  it("shows the over-target line in the warning colour", () => {
    renderBar(overspent);
    expect(
      screen
        .getByText(GOAL_CARD_COPY.overTargetLabel("$4,228.96"))
        .parentElement?.classList.contains("text-amber-700"),
    ).toBe(true);
  });

  it("does not say it is 100% funded", () => {
    renderBar(overspent);
    expect(screen.queryByText(GOAL_CARD_COPY.fundedLabel(100))).toBeNull();
  });

  it("says it reached its funding target, in green", () => {
    renderBar(overspent);
    expect(
      screen
        .getByText(GOAL_CARD_COPY.fullySpent)
        .classList.contains("text-green-600"),
    ).toBe(true);
  });

  it("does not show an amount to target", () => {
    renderBar(overspent);
    expect(
      screen.queryByText(GOAL_CARD_COPY.toTargetLabel({ amount: "$0.00" })),
    ).toBeNull();
  });

  it("runs the funded segment past the target to all it spent", () => {
    renderBar(overspent);
    expect(screen.getByRole("progressbar").style.width).toBe("100%");
  });

  it("draws funding past the target in blue, with no amber", () => {
    renderBar(overspent);
    expect(screen.queryByTestId("bar-overspent")).toBeNull();
  });

  it("explains the bar on the over-target line", () => {
    renderBar(overspent);
    expect(screen.getByText(GOAL_OVERSPENT_BAR_COPY.hint)).toBeDefined();
  });
});

describe("GoalProgressBar — cash cap warning", () => {
  it("warns when the target is above the ledger's cash cap", () => {
    renderBar({
      cashCap: 500,
      fundedAmount: 0,
      spentAmount: 0,
      targetAmount: 1200,
    });
    expect(screen.queryByRole("button")).not.toBeNull();
  });

  it("does not warn when the target is within the cash cap", () => {
    renderBar({
      cashCap: 5000,
      fundedAmount: 0,
      spentAmount: 0,
      targetAmount: 1200,
    });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not warn when the ledger has no cash cap", () => {
    renderBar({ fundedAmount: 0, spentAmount: 0, targetAmount: 1200 });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
