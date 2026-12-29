import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_ETA_COPY, GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalCard } from "@/components/goals/GoalCard";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { monthYearFormatter } from "@/lib/formatters";

afterEach(cleanup);

function makeGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "goal-abc",
    ledgerId: "ledger-1",
    name: "Emergency Fund",
    targetAmount: 5000,
    fundedAmount: 1000,
    owedAmount: 0,
    priority: 2,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

const MARCH = new Date(2027, 2, 1);

function etaText(container: HTMLElement) {
  return container.querySelector("[data-goal-eta]")?.textContent;
}

describe("GoalCard — ETA (#1067)", () => {
  it("shows an open goal's ETA in place of its status", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal()}
        ledgerName="Primary"
        eta={{ kind: "eta", date: MARCH }}
      />,
    );
    expect(etaText(container)).toContain(monthYearFormatter.format(MARCH));
    expect(container.textContent).not.toContain(GOALS_LIST_COPY.etaPlaceholder);
  });

  it("shows a dash when the budgets take every deposit", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal()}
        ledgerName="Primary"
        eta={{ kind: "no-rate" }}
      />,
    );
    expect(etaText(container)).toContain(GOAL_ETA_COPY.placeholder);
  });

  it("shows a funded goal as funded, with no ETA", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal({ fundedAmount: 5000 })}
        ledgerName="Primary"
        eta={{ kind: "funded" }}
      />,
    );
    expect(etaText(container)).toBeUndefined();
    expect(container.textContent).toContain(GOALS_LIST_COPY.etaFunded);
  });

  it("keeps an overspent goal's warning beside its ETA", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal({
          targetAmount: 100,
          fundedAmount: 50,
          owedAmount: 70,
          purchases: [{ id: "p1", amount: 120, date: "2026-06-01" }],
        })}
        ledgerName="Primary"
        eta={{ kind: "eta", date: MARCH }}
      />,
    );
    expect(container.textContent).toContain(GOALS_LIST_COPY.etaOverspent);
    expect(etaText(container)).toContain(monthYearFormatter.format(MARCH));
  });

  it("shows a goal spent ahead of funding its ETA in place of its status", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal({
          fundedAmount: 400,
          owedAmount: 600,
          purchases: [
            { id: "p1", amount: 1000, date: "2026-06-01", transactionId: "t1" },
          ],
        })}
        ledgerName="Primary"
        eta={{ kind: "eta", date: MARCH }}
      />,
    );
    // The status corner holds the ETA alone.
    const corner = container.querySelector("[data-goal-eta]")?.parentElement;
    expect(corner?.textContent).not.toContain(GOALS_LIST_COPY.etaOwed);
    expect(etaText(container)).toContain(monthYearFormatter.format(MARCH));
  });

  it("keeps the ETA's tooltip out of the card's link, so a tap opens it", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal()}
        ledgerName="Primary"
        eta={{ kind: "no-rate" }}
      />,
    );
    const trigger = container.querySelector(
      "[data-goal-eta] [data-slot='tooltip-trigger']",
    );
    expect(trigger).not.toBeNull();
    expect(trigger?.closest("a")).toBeNull();
  });

  it("shows no ETA on a closed goal", () => {
    const { container } = render(
      <GoalCard
        rank={1}
        goal={makeGoal({ closedAt: "2026-06-01" })}
        ledgerName="Primary"
        eta={{ kind: "eta", date: MARCH }}
      />,
    );
    expect(etaText(container)).toBeUndefined();
  });
});
