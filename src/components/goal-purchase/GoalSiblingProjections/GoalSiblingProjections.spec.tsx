import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_SIBLING_PROJECTIONS_COPY } from "@/components/goal-purchase/copy";
import {
  GoalSiblingProjections,
  type GoalSiblingProjectionsProps,
} from "@/components/goal-purchase/GoalSiblingProjections";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Emergency Fund",
    targetAmount: 1000,
    fundedAmount: 0,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const purchasedGoal = makeGoal({ id: "purchased", name: "Monitor" });
const vacation = makeGoal({
  id: "g2",
  name: "Vacation",
  priority: 2,
  targetAmount: 600,
});

const referenceDate = new Date(2025, 5, 1);
const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

function renderCard(props: Partial<GoalSiblingProjectionsProps> = {}) {
  render(
    <GoalSiblingProjections
      budgetInflows={[]}
      // A deposit last month: a full month to project from.
      inflows={[{ amount: 1200, date: "2025-05-01" }]}
      monthlyAllocation={1200}
      purchasedGoal={purchasedGoal}
      referenceDate={referenceDate}
      siblingGoals={[vacation]}
      {...props}
    />,
  );
}

describe("GoalSiblingProjections — structure", () => {
  it("shows the sibling projections title", () => {
    renderCard();
    expect(screen.getByText(GOAL_SIBLING_PROJECTIONS_COPY.title)).toBeDefined();
  });

  it("shows the footer text", () => {
    renderCard();
    expect(
      screen.getByText(GOAL_SIBLING_PROJECTIONS_COPY.footer),
    ).toBeDefined();
  });

  it("hides the card without a full month of deposits to go by", () => {
    renderCard({ inflows: [{ amount: 1200, date: "2025-06-01" }] });
    expect(screen.queryByText(GOAL_SIBLING_PROJECTIONS_COPY.title)).toBeNull();
  });

  it("hides the card when there are no sibling goals", () => {
    renderCard({ siblingGoals: [] });
    expect(screen.queryByText(GOAL_SIBLING_PROJECTIONS_COPY.title)).toBeNull();
  });
});

describe("GoalSiblingProjections — dates", () => {
  it("dates it later now than if this goal closed now, while this goal still takes a share", () => {
    // Monitor (rank 1) and Vacation (rank 2) share $1,200: Vacation gets
    // 1/3, $400 a month, so $600 takes 2 months; alone it takes 1.
    renderCard();
    expect(
      screen.getByText(monthFormatter.format(new Date(2025, 7, 1))),
    ).toBeDefined();
    expect(
      screen.getByText(monthFormatter.format(new Date(2025, 6, 1))),
    ).toBeDefined();
  });

  it("dates it now as the goal's own page does when this goal is funded", () => {
    // A funded goal takes no share, so Vacation gets it all either way.
    renderCard({
      purchasedGoal: makeGoal({ ...purchasedGoal, fundedAmount: 1000 }),
    });
    expect(
      screen.getAllByText(monthFormatter.format(new Date(2025, 6, 1))),
    ).toHaveLength(2);
  });

  it("dates both later while a closed goal is still owed", () => {
    // The owed goal ranks first, so Vacation drops from rank 2 to rank 3
    // (now) and from rank 1 to rank 2 (if this goal closed now).
    renderCard({
      siblingGoals: [
        vacation,
        makeGoal({
          closedAt: "2025-05-15",
          id: "owed",
          name: "Owed",
          owedAmount: 300,
        }),
      ],
    });
    // Now: (1/3) / (1 + 1/2 + 1/3) = 2/11 of $1,200, about $218 a month,
    // so $600 takes 3 months → Sep 2025.
    expect(
      screen.getByText(monthFormatter.format(new Date(2025, 8, 1))),
    ).toBeDefined();
    // Once done: (1/2) / (1 + 1/2) = 1/3, $400 a month, 2 months → Aug 2025.
    expect(
      screen.getByText(monthFormatter.format(new Date(2025, 7, 1))),
    ).toBeDefined();
  });

  it("explains the placeholder when the Budgets take all deposits", () => {
    renderCard({ monthlyAllocation: 0 });
    expect(
      screen.getAllByText(GOAL_SIBLING_PROJECTIONS_COPY.etaPlaceholder),
    ).toHaveLength(2);
    expect(
      screen.getAllByText(GOAL_SIBLING_PROJECTIONS_COPY.noRate),
    ).toHaveLength(2);
  });
});

describe("GoalSiblingProjections — rows", () => {
  it("shows each open sibling goal that still needs funding", () => {
    renderCard({
      siblingGoals: [
        makeGoal({ id: "g2", name: "Laptop", priority: 2 }),
        makeGoal({ id: "g3", name: "Keyboard", priority: 3 }),
      ],
    });
    expect(screen.getByText("Laptop")).toBeDefined();
    expect(screen.getByText("Keyboard")).toBeDefined();
  });

  it("leaves out a fully funded sibling", () => {
    renderCard({
      siblingGoals: [
        vacation,
        makeGoal({ id: "g3", name: "Already Funded", fundedAmount: 1000 }),
      ],
    });
    expect(screen.queryByText("Already Funded")).toBeNull();
  });

  it("leaves out a sibling whose purchases reached its target", () => {
    renderCard({
      siblingGoals: [
        vacation,
        makeGoal({
          id: "g3",
          name: "Paid Off",
          purchases: [{ id: "p1", amount: 1000, date: "2025-05-01" }],
        }),
      ],
    });
    expect(screen.queryByText("Paid Off")).toBeNull();
  });

  it("leaves out a closed sibling", () => {
    renderCard({
      siblingGoals: [
        vacation,
        makeGoal({
          closedAt: "2025-05-15",
          id: "g3",
          name: "Closed",
          owedAmount: 300,
        }),
      ],
    });
    expect(screen.queryByText("Closed")).toBeNull();
  });

  it("hides the whole card when every sibling is funded", () => {
    renderCard({
      siblingGoals: [makeGoal({ id: "g3", fundedAmount: 1000 })],
    });
    expect(screen.queryByText(GOAL_SIBLING_PROJECTIONS_COPY.title)).toBeNull();
  });
});
