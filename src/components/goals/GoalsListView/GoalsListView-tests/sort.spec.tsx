import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalsListView } from "@/components/goals/GoalsListView";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalOwnEta } from "@/lib/goal-own-eta";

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

const GOALS = [
  makeGoal({ id: "roof", name: "Roof", priority: 1 }),
  makeGoal({ id: "bike", name: "Bike", priority: 2 }),
  makeGoal({ id: "car", name: "Car", priority: 3 }),
];

const ETAS = new Map<string, GoalOwnEta>([
  ["roof", { kind: "no-rate" }],
  ["bike", { kind: "eta", date: new Date(2027, 5, 1) }],
  ["car", { kind: "eta", date: new Date(2026, 8, 1) }],
]);

function shownNames(): (string | null)[] {
  return ["Roof", "Bike", "Car"]
    .map((name) => screen.getByText(name))
    .sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map((element) => element.textContent);
}

describe("GoalsListView — sort (#1067)", () => {
  it("lists open goals by priority by default", () => {
    render(
      <GoalsListView
        // Out of order, as storage may give them.
        goals={[GOALS[2], GOALS[0], GOALS[1]].filter((g) => g !== undefined)}
        goalEtas={ETAS}
        ledgerNames={{ "ledger-1": "Primary" }}
        isLoading={false}
      />,
    );
    expect(shownNames()).toEqual(["Roof", "Bike", "Car"]);
  });

  it("lists the soonest first By ETA, with no date last", () => {
    render(
      <GoalsListView
        goals={GOALS}
        goalEtas={ETAS}
        ledgerNames={{ "ledger-1": "Primary" }}
        isLoading={false}
        sort="eta"
        onSortChange={vi.fn()}
      />,
    );
    expect(shownNames()).toEqual(["Car", "Bike", "Roof"]);
  });

  it("shows By ETA unpressed by default", () => {
    render(
      <GoalsListView
        goals={GOALS}
        ledgerNames={{ "ledger-1": "Primary" }}
        isLoading={false}
      />,
    );
    const button = screen.getByRole("button", {
      name: GOALS_LIST_COPY.sortByEta,
    });
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("asks for By ETA when it is picked", () => {
    const onSortChange = vi.fn();
    render(
      <GoalsListView
        goals={GOALS}
        ledgerNames={{ "ledger-1": "Primary" }}
        isLoading={false}
        onSortChange={onSortChange}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: GOALS_LIST_COPY.sortByEta }),
    );
    expect(onSortChange).toHaveBeenCalledWith("eta");
  });

  it("offers no sort with a single open goal", () => {
    render(
      <GoalsListView
        goals={GOALS.slice(0, 1)}
        ledgerNames={{ "ledger-1": "Primary" }}
        isLoading={false}
      />,
    );
    expect(
      screen.queryByRole("button", { name: GOALS_LIST_COPY.sortByEta }),
    ).toBeNull();
  });
});
