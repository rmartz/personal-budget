import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import { LedgerGoalsSummary } from "@/components/ledger-detail/LedgerGoalsSummary";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals";
import { buttonVariants } from "@/components/ui/button";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeSavingsGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "goal-1",
    ledgerId: "rainy-day",
    name: "Goal",
    targetAmount: 1000,
    fundedAmount: 100,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

function makeGoals(count: number) {
  // Listed out of order, so the summary has to sort them.
  return Array.from({ length: count }, (_, index) =>
    makeSavingsGoal({
      id: `goal-${String(count - index)}`,
      name: `Goal ${String(count - index)}`,
      priority: count - index,
    }),
  );
}

function renderSummary(
  openGoals: FundedGoal[],
  state: {
    budgets?: FundedBudget[];
    hideList?: boolean;
    isLoading?: boolean;
    onAddBill?: () => void;
    onAddBudget?: () => void;
  } = {},
) {
  const { budgets, onAddBudget = vi.fn(), ...rest } = state;
  render(
    <LedgerGoalsSummary
      {...rest}
      openGoals={openGoals}
      budgets={
        budgets === undefined
          ? undefined
          : { items: budgets, spent: {}, spentThisMonth: {}, onEdit: vi.fn() }
      }
      onAddBudget={onAddBudget}
      onAddGoal={vi.fn()}
      onDeleteGoal={vi.fn()}
      onEditGoal={vi.fn().mockResolvedValue(undefined)}
      onReorderGoal={vi.fn().mockResolvedValue(undefined)}
    />,
  );
}

function shownGoalNames() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("td:nth-child(3) a")?.textContent);
}

describe("LedgerGoalsSummary — Add bill (#1291)", () => {
  it("offers Add bill when it is given", () => {
    renderSummary([], { onAddBill: vi.fn() });
    expect(
      screen.getByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addBillButton,
      }),
    ).toBeDefined();
  });

  it("offers no Add bill without it", () => {
    renderSummary([]);
    expect(
      screen.queryByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addBillButton,
      }),
    ).toBeNull();
  });
});

describe("LedgerGoalsSummary", () => {
  it("shows the top three goals by priority", () => {
    renderSummary(makeGoals(5));
    expect(shownGoalNames()).toEqual(["Goal 1", "Goal 2", "Goal 3"]);
  });

  it("links to the ledger's goals on the Goals page when there are more", () => {
    renderSummary(makeGoals(4));
    expect(
      screen
        .getByRole("link", { name: LEDGER_GOALS_SUMMARY_COPY.seeAllLink(4) })
        .getAttribute("href"),
    ).toBe("/goals?ledger=rainy-day");
  });

  it("has no link when exactly three goals show", () => {
    renderSummary(makeGoals(3));
    expect(
      screen.queryByRole("link", {
        name: LEDGER_GOALS_SUMMARY_COPY.seeAllLink(3),
      }),
    ).toBeNull();
  });

  it("keeps the empty state when the ledger has no open goals", () => {
    renderSummary([]);
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_COPY.emptyStateMessage),
    ).toBeDefined();
  });

  it("shows no goals while they load", () => {
    renderSummary(makeGoals(2), { isLoading: true });
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("leaves the list out when asked", () => {
    renderSummary(makeGoals(2), { hideList: true });
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("names its section by its heading", () => {
    renderSummary([]);
    expect(
      screen.getByRole("region", { name: LEDGER_GOALS_SUMMARY_COPY.title }),
    ).toBeDefined();
  });

  it("adds a budget from its button", () => {
    const onAddBudget = vi.fn();
    renderSummary([], { onAddBudget });
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addBudgetButton,
      }),
    );
    expect(onAddBudget).toHaveBeenCalledOnce();
  });

  // The same as the page header's Add deposit: default size and variant (#1072).
  it("shows Add goal as a default-size primary button", () => {
    renderSummary([]);
    expect(
      screen.getByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addGoalButton,
      }).className,
    ).toBe(buttonVariants());
  });

  it("lists every budget and goal while the ledger has budgets", () => {
    const goals = [1, 2, 3, 4].map((priority) =>
      makeSavingsGoal({ id: `g${String(priority)}`, priority }),
    );
    const budget = {
      ...makeSavingsGoal({ id: "food", priority: 5 }),
      refills: true as const,
    };
    renderSummary(goals, { budgets: [budget] });
    expect(shownGoalNames()).toHaveLength(5);
  });
});
