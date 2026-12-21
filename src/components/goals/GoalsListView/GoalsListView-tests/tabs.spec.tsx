import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOALS_LIST_COPY } from "@/components/goals/copy";
import type { GoalsStatus } from "@/components/goals/goals-href";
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
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const ledgerNames: Record<string, string> = {
  "ledger-1": "Primary",
  "ledger-2": "Savings",
};

const goals = [
  makeGoal({ id: "open", name: "Emergency Fund" }),
  makeGoal({ id: "early", name: "Concert", closedAt: "2026-02-20" }),
  makeGoal({ id: "late", name: "Laptop", closedAt: "2026-03-05" }),
];

interface RenderGoalsOptions {
  status?: GoalsStatus;
  onStatusChange?: (status: GoalsStatus) => void;
  ledgerFilter?: string;
}

function renderGoals({
  status,
  onStatusChange,
  ledgerFilter,
}: RenderGoalsOptions) {
  render(
    <GoalsListView
      goals={goals}
      ledgerNames={ledgerNames}
      isLoading={false}
      ledgerFilter={ledgerFilter}
      status={status}
      onStatusChange={onStatusChange}
    />,
  );
}

/** The panel a tab controls. */
function panelOf(tab: HTMLElement): HTMLElement {
  const panel = document.getElementById(
    tab.getAttribute("aria-controls") ?? "",
  );
  if (panel === null) throw new Error("No panel for the tab");
  return panel;
}

describe("GoalsListView — selected tab", () => {
  it("shows Open Goals when no tab is given", () => {
    renderGoals({});
    expect(screen.queryByText("Concert")).toBeNull();
  });

  it("shows Closed Goals when given that tab", () => {
    renderGoals({ status: "closed" });
    expect(screen.getByText("Concert")).toBeDefined();
  });

  it("hides open goals on Closed Goals", () => {
    renderGoals({ status: "closed" });
    expect(screen.queryByText("Emergency Fund")).toBeNull();
  });

  it("reports the tab the user picks", () => {
    const onStatusChange = vi.fn();
    renderGoals({ onStatusChange });
    fireEvent.click(
      screen.getByRole("tab", { name: GOALS_LIST_COPY.closedTab(2) }),
    );
    expect(onStatusChange).toHaveBeenCalledWith("closed");
  });

  it("switches tabs by itself when nothing handles the change", () => {
    renderGoals({});
    fireEvent.click(
      screen.getByRole("tab", { name: GOALS_LIST_COPY.closedTab(2) }),
    );
    expect(screen.getByText("Concert")).toBeDefined();
  });

  it("follows the URL, not the click, when the page handles the change", () => {
    renderGoals({ onStatusChange: vi.fn() });
    fireEvent.click(
      screen.getByRole("tab", { name: GOALS_LIST_COPY.closedTab(2) }),
    );
    expect(screen.queryByText("Concert")).toBeNull();
  });

  it("keeps Closed Goals in the link back to every ledger's goals", () => {
    renderGoals({ status: "closed", ledgerFilter: "ledger-1" });
    expect(
      screen
        .getByRole("link", { name: GOALS_LIST_COPY.filterClearLink })
        .getAttribute("href"),
    ).toBe("/goals?status=closed");
  });
});

describe("GoalsListView — closed goals", () => {
  it("counts only open goals in the summary", () => {
    renderGoals({ status: "closed" });
    expect(
      screen.getByText(GOALS_LIST_COPY.goalCount(1), { exact: false }),
    ).toBeDefined();
  });

  it("lists closed goals under Closed Goals, latest first", () => {
    renderGoals({ status: "closed" });
    const tab = screen.getByRole("tab", {
      name: GOALS_LIST_COPY.closedTab(2),
    });
    const links = within(panelOf(tab)).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/goals/late/purchase",
      "/goals/early/purchase",
    ]);
  });

  it("says when no goal has closed yet", () => {
    render(
      <GoalsListView
        goals={[makeGoal()]}
        ledgerNames={ledgerNames}
        isLoading={false}
        status="closed"
      />,
    );
    expect(screen.getByText(GOALS_LIST_COPY.closedEmptyMessage)).toBeDefined();
  });
});
