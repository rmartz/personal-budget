import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_BAR_COPY, GOAL_CARD_COPY } from "@/components/goals/copy";
import { GoalProgressBar } from "@/components/goals/GoalProgressBar";
import {
  type BarFigures,
  makeBarProps,
} from "@/components/goals/GoalProgressBar/GoalProgressBar-tests/fixtures";

afterEach(cleanup);

function renderBar(figures: BarFigures) {
  return render(<GoalProgressBar {...makeBarProps(figures)} />);
}

describe("GoalProgressBar — headline", () => {
  it("leads with what the goal has left to spend", () => {
    renderBar({ fundedAmount: 850, spentAmount: 400, targetAmount: 3000 });
    expect(screen.getByText("$450.00")).toBeDefined();
  });

  it("names the headline figure as available", () => {
    renderBar({ fundedAmount: 850, spentAmount: 400, targetAmount: 3000 });
    expect(screen.getByText(GOAL_CARD_COPY.available)).toBeDefined();
  });

  it("gives all it was funded, spent or not, against its target", () => {
    renderBar({ fundedAmount: 850, spentAmount: 400, targetAmount: 3000 });
    expect(
      screen.getByText(
        GOAL_CARD_COPY.fundedOfTarget({
          funded: "$850.00",
          target: "$3,000.00",
        }),
      ),
    ).toBeDefined();
  });

  it("leads with all its funding while nothing is spent", () => {
    renderBar({ fundedAmount: 2500, spentAmount: 0, targetAmount: 10000 });
    expect(screen.getByText("$2,500.00")).toBeDefined();
  });
});

describe("GoalProgressBar — percent funded", () => {
  it("shows the funded percentage via the fundedLabel copy", () => {
    renderBar({ fundedAmount: 1000, spentAmount: 0, targetAmount: 4000 });
    expect(screen.getByText(GOAL_CARD_COPY.fundedLabel(25))).toBeDefined();
  });

  it("shows 0% funded when targetAmount is 0", () => {
    renderBar({ fundedAmount: 0, spentAmount: 0, targetAmount: 0 });
    expect(screen.getByText(GOAL_CARD_COPY.fundedLabel(0))).toBeDefined();
  });

  it("shows 100% when fully funded", () => {
    renderBar({ fundedAmount: 5000, spentAmount: 0, targetAmount: 5000 });
    expect(screen.getByText(GOAL_CARD_COPY.fundedLabel(100))).toBeDefined();
  });
});

describe("GoalProgressBar — amount remaining", () => {
  it("shows the amount to target when not fully funded", () => {
    renderBar({ fundedAmount: 1000, spentAmount: 0, targetAmount: 5000 });
    expect(
      screen.getByText(GOAL_CARD_COPY.toTargetLabel({ amount: "$4,000.00" })),
    ).toBeDefined();
  });

  it("does not show an amount to target when fully funded", () => {
    renderBar({ fundedAmount: 5000, spentAmount: 0, targetAmount: 5000 });
    expect(
      screen.queryByText(GOAL_CARD_COPY.toTargetLabel({ amount: "$0.00" })),
    ).toBeNull();
  });
});

describe("GoalProgressBar — fully funded indicator", () => {
  it("shows the fully funded label when fundedAmount equals targetAmount", () => {
    renderBar({ fundedAmount: 3000, spentAmount: 0, targetAmount: 3000 });
    expect(screen.getByText(GOAL_CARD_COPY.fullyFunded)).toBeDefined();
  });

  it("shows the fully funded label when fundedAmount exceeds targetAmount", () => {
    renderBar({ fundedAmount: 4000, spentAmount: 0, targetAmount: 3000 });
    expect(screen.getByText(GOAL_CARD_COPY.fullyFunded)).toBeDefined();
  });

  it("does not show fully funded label when not fully funded", () => {
    renderBar({ fundedAmount: 2999, spentAmount: 0, targetAmount: 3000 });
    expect(screen.queryByText(GOAL_CARD_COPY.fullyFunded)).toBeNull();
  });
});

describe("GoalProgressBar — spent and available key", () => {
  it("keys the bar's pale part to what was spent", () => {
    renderBar({ fundedAmount: 1200, spentAmount: 725.5, targetAmount: 3000 });
    expect(
      screen.getByText(GOAL_CARD_COPY.spentLabel({ spent: "$725.50" })),
    ).toBeDefined();
  });

  it("keys the bar's blue part to what is available", () => {
    renderBar({ fundedAmount: 1200, spentAmount: 725.5, targetAmount: 3000 });
    expect(
      screen.getByText(GOAL_CARD_COPY.availableLabel({ available: "$474.50" })),
    ).toBeDefined();
  });

  it("leaves the available key out once all funding is spent", () => {
    renderBar({ fundedAmount: 3000, spentAmount: 3000, targetAmount: 3000 });
    expect(
      screen.queryByText(GOAL_CARD_COPY.availableLabel({ available: "$0.00" })),
    ).toBeNull();
  });

  it("puts the key before the percent funded, so it wraps above it", () => {
    renderBar({ fundedAmount: 1200, spentAmount: 400, targetAmount: 3000 });
    const key = screen.getByText(
      GOAL_CARD_COPY.spentLabel({ spent: "$400.00" }),
    );
    const percent = screen.getByText(GOAL_CARD_COPY.fundedLabel(40));
    expect(
      key.compareDocumentPosition(percent) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("draws the spent funding as its share of the funded part", () => {
    // 40% funded, of which $400 of $1,200 spent: a third of it.
    renderBar({ fundedAmount: 1200, spentAmount: 400, targetAmount: 3000 });
    expect(parseFloat(screen.getByTestId("bar-spent").style.width)).toBeCloseTo(
      33.33,
      2,
    );
  });

  it("reads out the spent and unspent funding", () => {
    renderBar({ fundedAmount: 1200, spentAmount: 400, targetAmount: 3000 });
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      [
        GOAL_BAR_COPY.spent({ amount: "$400.00" }),
        GOAL_BAR_COPY.unspent({ amount: "$800.00" }),
        GOAL_BAR_COPY.unfunded("$1,800.00"),
      ].join(", "),
    );
  });

  it("leaves out the spent key when nothing has been spent", () => {
    renderBar({ fundedAmount: 1200, spentAmount: 0, targetAmount: 3000 });
    expect(
      screen.queryByText(GOAL_CARD_COPY.spentLabel({ spent: "$0.00" })),
    ).toBeNull();
  });

  it("draws no spent part when nothing has been spent", () => {
    renderBar({ fundedAmount: 1200, spentAmount: 0, targetAmount: 3000 });
    expect(screen.queryByTestId("bar-spent")).toBeNull();
  });
});

describe("GoalProgressBar — fully spent", () => {
  it("says a fully spent goal reached its funding target, without suggesting closing it", () => {
    renderBar({ fundedAmount: 3000, spentAmount: 3000, targetAmount: 3000 });
    expect(screen.getByText(GOAL_CARD_COPY.fullySpent)).toBeDefined();
  });

  it("styles a goal spent exactly to its target as a success", () => {
    renderBar({ fundedAmount: 3000, spentAmount: 3000, targetAmount: 3000 });
    expect(
      screen
        .getByText(GOAL_CARD_COPY.fullySpent)
        .classList.contains("text-green-600"),
    ).toBe(true);
  });
});
