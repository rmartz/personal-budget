import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { Ledger } from "@/lib/types";

import { LEDGER_DETAIL_COPY } from "./copy";
import { LedgerDetailView } from "./LedgerDetailView";

afterEach(cleanup);

function makeLedger(overrides: Partial<Ledger> = {}): Ledger {
  return {
    id: "ledger-1",
    name: "Test Ledger",
    cashBalance: 500,
    investmentBalance: 200,
    cashCap: 1000,
    goalsCount: 0,
    ...overrides,
  };
}

/** A ledger with neither a cash cap nor an investment balance. */
function makeSimpleLedger(overrides: Partial<Ledger> = {}): Ledger {
  return makeLedger({ cashCap: undefined, investmentBalance: 0, ...overrides });
}

function makeTransaction(): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    date: new Date(2026, 4, 10),
    description: "Paycheck",
    amount: 300,
    type: BudgetLedgerTransactionType.Deposit,
  };
}

function makeGoal(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Emergency Fund",
    targetAmount: 5000,
    fundedAmount: 1000,
    priority: 1,
    ...overrides,
  };
}

const baseProps = {
  transactions: [],
  savingsGoals: [],
  isLoading: false,
  onSaveLedger: vi.fn().mockResolvedValue(undefined),
  onAddExpense: vi.fn(),
  onAddDeposit: vi.fn(),
  onAddGoal: vi.fn(),
  onDeleteTransaction: vi.fn(),
  onEditTransaction: vi.fn(),
  onDeleteGoal: vi.fn(),
  onEditGoal: vi.fn().mockResolvedValue(undefined),
  onReorderGoal: vi.fn().mockResolvedValue(undefined),
};

describe("LedgerDetailView", () => {
  describe("breadcrumb", () => {
    it("renders a link back to /ledgers", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      const link = screen.getByRole("link", {
        name: LEDGER_DETAIL_COPY.breadcrumbParent,
      });
      expect(link).toBeDefined();
      expect(link.getAttribute("href")).toBe("/ledgers");
    });
  });

  describe("header", () => {
    it("renders the ledger name as heading", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeLedger({ name: "Everyday Spending" })}
        />,
      );
      expect(screen.getAllByText("Everyday Spending").length).toBeGreaterThan(
        0,
      );
    });

    it("renders the edit ledger trigger button", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeLedger({ name: "Test Ledger" })}
        />,
      );
      // EditLedgerDialog renders a trigger with aria-label "Edit {name}"
      expect(
        screen.getByRole("button", { name: /edit test ledger/i }),
      ).toBeDefined();
    });

    it("renders the Add Expense button", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getAllByText(LEDGER_DETAIL_COPY.addExpenseButton).length,
      ).toBeGreaterThan(0);
    });

    it("renders the Add Deposit button", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getAllByText(LEDGER_DETAIL_COPY.addDepositButton).length,
      ).toBeGreaterThan(0);
    });
  });

  describe("summary cards", () => {
    it("renders the total balance section title", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getByText(LEDGER_DETAIL_COPY.totalSectionTitle),
      ).toBeDefined();
    });

    it("renders the total balance as cash plus investment", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeLedger({ cashBalance: 300, investmentBalance: 700 })}
        />,
      );
      expect(screen.getByText("$1,000.00")).toBeDefined();
    });

    it("renders the cash/investment split section title", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getByText(LEDGER_DETAIL_COPY.splitSectionTitle),
      ).toBeDefined();
    });

    it("renders the this-month section title", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getByText(LEDGER_DETAIL_COPY.monthSectionTitle),
      ).toBeDefined();
    });
  });

  describe("goals section", () => {
    it("renders the goals section title", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getByText(LEDGER_DETAIL_COPY.goalsSectionTitle),
      ).toBeDefined();
    });

    it("renders the Add Goal button", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeLedger()} />);
      expect(
        screen.getByRole("button", { name: LEDGER_DETAIL_COPY.addGoalButton }),
      ).toBeDefined();
    });

    it("renders goal names from savingsGoals prop", () => {
      const goals = [
        makeGoal({ id: "g1", name: "Emergency Fund" }),
        makeGoal({ id: "g2", name: "Vacation" }),
      ];
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeLedger()}
          savingsGoals={goals}
        />,
      );
      expect(screen.getByText("Emergency Fund")).toBeDefined();
      expect(screen.getByText("Vacation")).toBeDefined();
    });
  });

  describe("cash and investment split", () => {
    it("is hidden without a cash cap or investment balance", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeSimpleLedger()} />);
      expect(
        screen.queryByText(LEDGER_DETAIL_COPY.splitSectionTitle),
      ).toBeNull();
    });

    it("leaves the cash cap out of the header when hidden", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          savingsGoals={[makeGoal()]}
        />,
      );
      expect(screen.getByText(LEDGER_DETAIL_COPY.headerGoals(1))).toBeDefined();
    });

    it("is shown with a negative investment balance and no cash cap", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger({ investmentBalance: -40 })}
        />,
      );
      expect(
        screen.getByText(LEDGER_DETAIL_COPY.splitSectionTitle),
      ).toBeDefined();
    });
  });

  describe("next steps", () => {
    const nextSteps = () =>
      screen.queryByText(LEDGER_DETAIL_COPY.nextStepsTitle);
    const noTransactions = () =>
      screen.queryByText(LEDGER_TRANSACTION_LIST_COPY.emptyStateMessage);
    const noGoals = () =>
      screen.queryByText(SAVINGS_GOAL_LIST_COPY.emptyStateMessage);

    it("are shown for an empty ledger", () => {
      render(<LedgerDetailView {...baseProps} ledger={makeSimpleLedger()} />);
      expect(nextSteps()).not.toBeNull();
    });

    it("are not shown once the ledger has a goal", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          savingsGoals={[makeGoal()]}
        />,
      );
      expect(nextSteps()).toBeNull();
    });

    it("are not shown once the ledger has a transaction", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          transactions={[makeTransaction()]}
        />,
      );
      expect(nextSteps()).toBeNull();
    });

    it("leave an empty ledger with a cash cap as it was", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger({ cashCap: 500 })}
        />,
      );
      expect([nextSteps(), noTransactions() === null]).toEqual([null, false]);
    });

    it("show no empty guidance while loading", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          isLoading={true}
        />,
      );
      expect([nextSteps(), noTransactions(), noGoals()]).toEqual([
        null,
        null,
        null,
      ]);
    });

    it("show no empty guidance when loading failed", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          hasError={true}
        />,
      );
      expect([nextSteps(), noTransactions(), noGoals()]).toEqual([
        null,
        null,
        null,
      ]);
    });
  });

  describe("load error", () => {
    it("is announced", () => {
      render(
        <LedgerDetailView {...baseProps} ledger={undefined} hasError={true} />,
      );
      expect(screen.getByRole("alert").textContent).toBe(
        LEDGER_DETAIL_COPY.loadError,
      );
    });

    it("keeps the data that did load", () => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          savingsGoals={[makeGoal({ name: "Emergency Fund" })]}
          hasError={true}
        />,
      );
      expect(screen.getByText("Emergency Fund")).toBeDefined();
    });
  });
});
