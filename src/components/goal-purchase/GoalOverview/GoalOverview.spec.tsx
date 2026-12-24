import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_OVERVIEW_COPY as COPY } from "@/components/goal-purchase/copy";
import { GoalOverview } from "@/components/goal-purchase/GoalOverview";
import { GOAL_CARD_COPY } from "@/components/goals/copy";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalOwnEta } from "@/lib/goal-own-eta";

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

function renderOverview({
  eta = { kind: "no-history" },
  goal = makeGoal(),
  ledgerCashBalance = 5000,
}: { eta?: GoalOwnEta; goal?: FundedGoal; ledgerCashBalance?: number } = {}) {
  render(
    <GoalOverview
      eta={eta}
      goal={goal}
      ledgerCashBalance={ledgerCashBalance}
    />,
  );
}

describe("GoalOverview — figures", () => {
  it("shows the same funded figure as the Goals list", () => {
    renderOverview();
    expect(
      screen.getByText(
        GOAL_CARD_COPY.fundedOfTarget({
          funded: "$650.00",
          target: "$3,000.00",
        }),
      ),
    ).toBeDefined();
  });

  it("says how the goal fills", () => {
    renderOverview();
    expect(screen.getByText(COPY.fillNote)).toBeDefined();
  });
});

describe("GoalOverview — expected date", () => {
  it("shows the month the goal is expected to be funded by", () => {
    renderOverview({ eta: { kind: "eta", date: new Date(2027, 5, 1) } });
    expect(screen.getByText(COPY.eta({ month: "Jun 2027" }))).toBeDefined();
  });

  it("says why there is no date before a full month of deposits", () => {
    renderOverview({ eta: { kind: "no-history" } });
    expect(screen.getByText(COPY.noHistory)).toBeDefined();
  });

  it("says why there is no date when the budgets take everything", () => {
    renderOverview({ eta: { kind: "no-rate" } });
    expect(screen.getByText(COPY.noRate)).toBeDefined();
  });

  it("shows no expected date for a closed goal", () => {
    renderOverview({
      eta: { kind: "no-rate" },
      goal: makeGoal({ closedAt: "2026-03-09" }),
    });
    expect(screen.queryByText(COPY.noRate)).toBeNull();
  });

  it("shows no fill note for a closed goal", () => {
    renderOverview({ goal: makeGoal({ closedAt: "2026-03-09" }) });
    expect(screen.queryByText(COPY.fillNote)).toBeNull();
  });
});

describe("GoalOverview — unspent funding beyond the ledger's cash", () => {
  it("warns when unspent funding is more than the cash", () => {
    renderOverview({ ledgerCashBalance: 100 });
    expect(screen.getByText(COPY.unspentBeyondCash)).toBeDefined();
  });

  it("adds nothing when the cash covers the unspent funding", () => {
    renderOverview({ ledgerCashBalance: 250 });
    expect(screen.queryByText(COPY.unspentBeyondCash)).toBeNull();
  });

  it("counts an overspent ledger as having no cash", () => {
    renderOverview({ ledgerCashBalance: -50 });
    expect(
      screen.getByText(COPY.unspentBeyondCashSource({ cash: "$0.00" })),
    ).toBeDefined();
  });
});
