import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_CARD_COPY, GOAL_FIGURES_COPY } from "@/components/goals/copy";
import { GoalFigures } from "@/components/goals/GoalFigures";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "vacation",
    ledgerId: "emergency-fund",
    name: "Vacation",
    targetAmount: 3000,
    fundedAmount: 650,
    owedAmount: 0,
    priority: 2,
    purchases: [{ id: "airfare", amount: 400, date: "2026-03-09" }],
    closedPeriods: [],
    ...overrides,
  };
}

describe("GoalFigures", () => {
  it("leads with what is left to spend", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(screen.getByText("$250.00")).toBeDefined();
  });

  it("shows everything funded, spent or not", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(
      screen.getByText(
        GOAL_CARD_COPY.fundedOfTarget({
          funded: "$650.00",
          target: "$3,000.00",
        }),
      ),
    ).toBeDefined();
  });

  it("shows what is left to fund up to the target", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(
      screen.getByText(GOAL_CARD_COPY.toTargetLabel({ amount: "$2,350.00" })),
    ).toBeDefined();
  });

  it("keys what was spent", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(
      screen.getByText(GOAL_CARD_COPY.spentLabel({ spent: "$400.00" })),
    ).toBeDefined();
  });

  it("shows what a closed goal spent of its target", () => {
    render(
      <GoalFigures
        goal={makeGoal({ closedAt: "2026-03-09", fundedAmount: 400 })}
      />,
    );
    expect(
      screen.getByText(
        GOAL_FIGURES_COPY.closedSpent({
          spent: "$400.00",
          target: "$3,000.00",
        }),
      ),
    ).toBeDefined();
  });

  it("adds what a closed goal spent ahead of its funding", () => {
    render(
      <GoalFigures
        goal={makeGoal({
          closedAt: "2026-03-09",
          fundedAmount: 150,
          owedAmount: 250,
        })}
      />,
    );
    expect(
      screen.getByText(
        GOAL_FIGURES_COPY.closedSpentAhead({
          ahead: "$250.00",
          spent: "$400.00",
          target: "$3,000.00",
        }),
      ),
    ).toBeDefined();
  });
});
