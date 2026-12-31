import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem";
import { BudgetRowAmounts } from "@/components/budgets/BudgetListItem/BudgetRowAmounts";
import type { LongerPeriodAmount } from "@/lib/budgets/longer-period";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeBudget(months: LongerPeriodAmount["months"]): FundedBudget {
  return {
    closedPeriods: [],
    fundedAmount: 200,
    id: "travel",
    ledgerId: "ledger-1",
    longerPeriod: { amount: 100 * months, months },
    monthlyAmount: 100,
    name: "Travel",
    owedAmount: 0,
    priority: 1,
    purchases: [],
    refills: true,
  };
}

describe("BudgetRowAmounts — longer than a month (#1392)", () => {
  it.each([
    [3, COPY.periodLabels.threeMonths({ amount: "$300.00" })],
    [6, COPY.periodLabels.sixMonths({ amount: "$600.00" })],
    [12, COPY.periodLabels.year({ amount: "$1,200.00" })],
  ] as const)("shows the amount for its %d months", (months, label) => {
    render(<BudgetRowAmounts budget={makeBudget(months)} />);
    expect(screen.getByText(label)).toBeDefined();
  });

  it("shows what it collects a month once", () => {
    render(<BudgetRowAmounts budget={makeBudget(12)} />);
    expect(screen.getAllByText(COPY.monthlyLabel("$100.00"))).toHaveLength(1);
  });
});
