import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalsListView } from "@/components/goals/GoalsListView";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(
  overrides: Partial<FundedSavingsGoal> = {},
): FundedSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Emergency Fund",
    targetAmount: 5000,
    fundedAmount: 1000,
    priority: 1,
    kind: "single",
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const goals = [
  makeGoal({ id: "a", ledgerId: "ledger-1", name: "Winter tires" }),
  makeGoal({ id: "b", ledgerId: "ledger-2", name: "Beach trip" }),
];

const ledgerNames: Record<string, string> = {
  "ledger-1": "Car Fund",
  "ledger-2": "Travel",
};

function renderFiltered(ledgerFilter: string | undefined) {
  render(
    <GoalsListView
      goals={goals}
      isLoading={false}
      ledgerFilter={ledgerFilter}
      ledgerNames={ledgerNames}
    />,
  );
}

describe("GoalsListView — ledger filter", () => {
  it("shows the filtered ledger's goals", () => {
    renderFiltered("ledger-2");
    expect(screen.getByText("Beach trip")).toBeDefined();
  });

  it("leaves out other ledgers' goals", () => {
    renderFiltered("ledger-2");
    expect(screen.queryByText("Winter tires")).toBeNull();
  });

  it("says which ledger the goals are filtered to", () => {
    renderFiltered("ledger-2");
    expect(
      screen.getByText(GOALS_LIST_COPY.filterNotice("Travel")),
    ).toBeDefined();
  });

  it("names an unknown ledger by its id", () => {
    renderFiltered("ledger-9");
    expect(
      screen.getByText(GOALS_LIST_COPY.filterNotice("ledger-9")),
    ).toBeDefined();
  });

  it("links to every goal to clear the filter", () => {
    renderFiltered("ledger-2");
    expect(
      screen
        .getByRole("link", { name: GOALS_LIST_COPY.filterClearLink })
        .getAttribute("href"),
    ).toBe("/goals");
  });

  it("shows no filter notice without a filter", () => {
    renderFiltered(undefined);
    expect(
      screen.queryByRole("link", { name: GOALS_LIST_COPY.filterClearLink }),
    ).toBeNull();
  });
});
