import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_CARD_COPY } from "@/components/goals/copy";
import { GoalsListView } from "@/components/goals/GoalsListView";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(overrides: Partial<FundedGoal>): FundedGoal {
  return {
    id: "goal",
    ledgerId: "ledger-1",
    name: "Goal",
    targetAmount: 5000,
    fundedAmount: 0,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

function priorityOf(name: string): string | undefined {
  return (
    screen.getByText(name).closest("[data-goal-card]")?.querySelector("span")
      ?.textContent ?? undefined
  );
}

describe("GoalsListView — priority", () => {
  it("numbers each goal by its rank among its ledger's open goals", () => {
    render(
      <GoalsListView
        goals={[
          makeGoal({ id: "a", name: "Roof", priority: 3 }),
          makeGoal({ id: "b", name: "Bike", priority: 7 }),
          makeGoal({ id: "c", name: "Car", ledgerId: "ledger-2", priority: 4 }),
          makeGoal({
            id: "d",
            name: "Concert",
            priority: 1,
            closedAt: "2026-02-20",
          }),
        ]}
        ledgerNames={{ "ledger-1": "Primary", "ledger-2": "Savings" }}
        isLoading={false}
      />,
    );
    expect([priorityOf("Roof"), priorityOf("Bike"), priorityOf("Car")]).toEqual(
      [
        `PRIMARY · ${GOAL_CARD_COPY.priorityLabel(1).toUpperCase()}`,
        `PRIMARY · ${GOAL_CARD_COPY.priorityLabel(2).toUpperCase()}`,
        `SAVINGS · ${GOAL_CARD_COPY.priorityLabel(1).toUpperCase()}`,
      ],
    );
  });
});
