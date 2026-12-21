import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BUDGET_LIST_ITEM_COPY } from "@/components/budgets/BudgetListItem";
import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  baseProps,
  makeSimpleLedger,
  makeTransaction,
  nextSteps,
} from "@/components/ledger-detail/LedgerDetailView-tests/fixtures";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const fuel: FundedBudget = {
  id: "fuel",
  ledgerId: "ledger-1",
  name: "Fuel",
  targetAmount: 100,
  fundedAmount: 100,
  owedAmount: 0,
  priority: 1,
  kind: "multi",
  refills: true,
  purchases: [],
  closedPeriods: [],
};

const gas = {
  ...makeTransaction(),
  id: "gas",
  type: BudgetLedgerTransactionType.Expense,
  amount: 40,
  description: "Gas",
  goalId: "fuel",
};

describe("LedgerDetailView — budgets", () => {
  it("isn't empty when it holds only a budget", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        budgets={[fuel]}
      />,
    );
    expect(nextSteps()).toBeNull();
  });

  it("shows what a budget has left after its spending", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        budgets={[fuel]}
        budgetIds={new Set(["fuel"])}
        transactions={[gas]}
      />,
    );
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.collectingLabel("$0.00")),
    ).toBeDefined();
  });

  it("names the budget an expense was spent from", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        budgets={[fuel]}
        budgetIds={new Set(["fuel"])}
        transactions={[gas]}
      />,
    );
    expect(
      screen.getAllByText(LEDGER_TRANSACTION_LIST_COPY.budgetLinkLabel("Fuel"))
        .length,
    ).toBeGreaterThan(0);
  });
});
