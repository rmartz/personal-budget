import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_CARD_COPY } from "@/components/goals/copy";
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
  it("shows everything funded, spent or not", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(screen.getByText("$650.00")).toBeDefined();
  });

  it("shows what is left to fund up to the target", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(
      screen.getByText(GOAL_CARD_COPY.toGoLabel("$2,350.00")),
    ).toBeDefined();
  });

  it("splits what was funded into spent and unspent", () => {
    render(<GoalFigures goal={makeGoal()} />);
    expect(
      screen.getByText(GOAL_CARD_COPY.spentLabel("$400.00", "$250.00")),
    ).toBeDefined();
  });

  it("shows what a closed goal spent of its target", () => {
    render(
      <GoalFigures
        goal={makeGoal({ closedAt: "2026-03-09", fundedAmount: 400 })}
      />,
    );
    expect(
      screen.getByText(GOAL_CARD_COPY.closedSpentLabel("$400.00", "$3,000.00")),
    ).toBeDefined();
  });
});
