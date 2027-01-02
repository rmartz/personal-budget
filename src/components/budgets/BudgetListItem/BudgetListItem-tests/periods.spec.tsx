import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BUDGET_LIST_ITEM_COPY as COPY,
  BudgetListItemView,
} from "@/components/budgets/BudgetListItem";
import { removeNarrowCopies } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

/** A $100 weekly Budget with $64 left in the week from Monday March 8. */
function makeWeekly(overrides: Partial<FundedBudget> = {}): FundedBudget {
  return {
    cadence: { anchorOn: "2027-03-01", every: 1, unit: "week" },
    closedPeriods: [],
    collected: [{ amount: 217.41, month: "2027-04" }],
    fundedAmount: 900,
    id: "groceries",
    ledgerId: "ledger-1",
    name: "Groceries",
    owedAmount: 0,
    period: {
      availableAmount: 64,
      carriedInAmount: 44,
      end: "2027-03-14",
      nextMonthTarget: 434.82,
      start: "2027-03-08",
    },
    periodAmount: 100,
    priority: 1,
    purchases: [],
    refills: true,
    ...overrides,
  };
}

function renderRow(budget: FundedBudget) {
  render(
    <table>
      <tbody>
        <BudgetListItemView
          swipe={CLOSED_SWIPE}
          budget={budget}
          spentAmount={300}
          spentThisMonthAmount={300}
          month="2027-03"
          rank={1}
          deleteDialogOpen={false}
          editDialogOpen={false}
          onDeleteDialogOpenChange={vi.fn()}
          onEditDialogOpenChange={vi.fn()}
          onDeleteConfirm={vi.fn()}
          onEdit={vi.fn()}
        />
      </tbody>
    </table>,
  );
  removeNarrowCopies();
}

const twoWeeks: Partial<FundedBudget> = {
  cadence: { anchorOn: "2027-03-01", every: 2, unit: "week" },
};
const ahead = {
  availableAmount: -50,
  carriedInAmount: 0,
  end: "2027-03-14",
  nextMonthTarget: 434.82,
  start: "2027-03-08",
};

describe("BudgetListItemView — a Budget that repeats faster (#1307)", () => {
  it("says more than the next week pays for spending past a week's amount", () => {
    renderRow(makeWeekly({ period: { ...ahead, availableAmount: -300 } }));
    expect(
      screen.getByText(COPY.comesOffNextPeriods({ day: "Mar 15" })),
    ).toBeDefined();
  });

  it("leads with what is left this week", () => {
    renderRow(makeWeekly());
    expect(
      screen.getByText(COPY.leftThisWeek({ amount: "$64.00" })),
    ).toBeDefined();
  });

  it("says the day a longer period runs through", () => {
    renderRow(makeWeekly(twoWeeks));
    expect(
      screen.getByText(COPY.leftThrough({ amount: "$64.00", day: "Mar 14" })),
    ).toBeDefined();
  });

  it("shows what earlier weeks left", () => {
    renderRow(makeWeekly());
    expect(
      screen.getByText(COPY.carriedOverLabel({ amount: "$44.00" })),
    ).toBeDefined();
  });

  describe("once it has spent from what it carried over (#1451)", () => {
    // It started the week with $80 from before, and $40 of that is left.
    const spentFrom: FundedBudget["period"] = {
      availableAmount: 40,
      carriedInAmount: 80,
      end: "2027-03-14",
      nextMonthTarget: 434.82,
      start: "2027-03-08",
    };

    it("still shows all it carried over", () => {
      renderRow(makeWeekly({ period: spentFrom }));
      expect(
        screen.getByText(COPY.carriedOverLabel({ amount: "$80.00" })),
      ).toBeDefined();
    });

    it("still shows it once the week is spent ahead", () => {
      renderRow(makeWeekly({ period: { ...spentFrom, availableAmount: -20 } }));
      expect(
        screen.getByText(COPY.carriedOverLabel({ amount: "$80.00" })),
      ).toBeDefined();
    });

    it("compares a lowered cap with what is left of it", () => {
      renderRow(makeWeekly({ period: spentFrom, targetAmount: 50 }));
      expect(screen.queryByText(/cap applies/)).toBeNull();
    });
  });

  it("says when a cap below what it carried over applies (#1398)", () => {
    renderRow(makeWeekly({ targetAmount: 20 }));
    expect(
      screen.getByText(COPY.capAppliesOn({ day: "Mar 15" })),
    ).toBeDefined();
  });

  it("says nothing of a cap that covers what it carried over", () => {
    renderRow(makeWeekly({ targetAmount: 44 }));
    expect(screen.queryByText(/cap applies/)).toBeNull();
  });

  it("says spending ahead comes off next week, without a warning", () => {
    renderRow(makeWeekly({ period: ahead }));
    expect(
      screen.getByText(COPY.periodSpentAhead({ amount: "$50.00" })).className,
    ).not.toMatch(/warning|destructive/);
    expect(screen.getByText(COPY.comesOffNextWeek)).toBeDefined();
  });

  it("says the day a longer period's spending ahead comes off", () => {
    renderRow(makeWeekly({ ...twoWeeks, period: ahead }));
    expect(
      screen.getByText(COPY.comesOffNextPeriod({ day: "Mar 15" })),
    ).toBeDefined();
  });

  it("keeps next month's money whole after spending ahead", () => {
    renderRow(makeWeekly({ period: ahead }));
    expect(screen.getByText(COPY.collectingLabel("$217.41"))).toBeDefined();
  });

  it("shows what it keeps for later periods, apart from what is left", () => {
    renderRow(makeWeekly());
    const kept = screen.getByText(COPY.keptLabel({ amount: "$318.59" }));
    expect(kept.closest("td")).not.toBe(
      screen.getByText(COPY.leftThisWeek({ amount: "$64.00" })).closest("td"),
    );
  });

  it("says nothing of later periods when it keeps nothing for them", () => {
    renderRow(makeWeekly({ fundedAmount: 581.41 }));
    expect(screen.queryByText(/kept for later periods/)).toBeNull();
  });

  it("shows a full bar when next month needs nothing more", () => {
    renderRow(makeWeekly({ period: { ...ahead, nextMonthTarget: 0 } }));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      COPY.nextMonthCovered,
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "100",
    );
  });

  it("says next month needs nothing more, not that $0 is set aside", () => {
    renderRow(
      makeWeekly({ collected: [], period: { ...ahead, nextMonthTarget: 0 } }),
    );
    expect(screen.getByText(COPY.nextMonthCovered)).toBeDefined();
    expect(screen.queryByText(COPY.collectingLabel("$0.00"))).toBeNull();
  });

  it("shows its weekly amount and what that is a month", () => {
    renderRow(makeWeekly());
    expect(
      screen.getByText(COPY.periodLabels.week({ amount: "$100.00" })),
    ).toBeDefined();
    expect(
      screen.getByText(COPY.steadyLabel({ amount: "$435" })),
    ).toBeDefined();
  });

  it("shows twice a month's monthly amount exactly", () => {
    renderRow(
      makeWeekly({
        cadence: {
          anchorOn: "2027-03-01",
          every: 1,
          secondDay: 15,
          unit: "twiceMonthly",
        },
      }),
    );
    expect(screen.getByText(COPY.monthlyLabel("$200.00"))).toBeDefined();
  });
});
