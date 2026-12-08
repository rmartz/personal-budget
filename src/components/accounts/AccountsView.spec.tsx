import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type ReconciliationExpense,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";
import { currencyFormatter } from "@/lib/formatters";

import { AccountsView, type AccountsViewProps } from "./AccountsView";
import { ACCOUNTS_PAGE_COPY } from "./copy";

afterEach(cleanup);

function makeAccount(
  overrides: Partial<ReconciliationAccount> = {},
): ReconciliationAccount {
  return {
    id: "account-1",
    name: "Chase Checking",
    tier: ReconciliationAccountTier.ShortTerm,
    ...overrides,
  };
}

function makeExpense(
  overrides: Partial<ReconciliationExpense> = {},
): ReconciliationExpense {
  return {
    id: "expense-1",
    name: "Rent",
    type: ReconciliationExpenseType.StatementBalance,
    typicalAmount: 2000,
    ...overrides,
  };
}

function renderView(props: Partial<AccountsViewProps> = {}) {
  return render(
    <AccountsView
      accounts={[]}
      expenseAmounts={{}}
      expenses={[]}
      onAddAccount={() => undefined}
      {...props}
    />,
  );
}

describe("AccountsView", () => {
  it("shows the Accounts title as an h1 heading", () => {
    renderView();
    expect(
      screen.getByRole("heading", { level: 1, name: ACCOUNTS_PAGE_COPY.title }),
    ).toBeDefined();
  });

  it("shows the setup section heading", () => {
    renderView();
    expect(
      screen.getByText(ACCOUNTS_PAGE_COPY.setupSectionHeading),
    ).toBeDefined();
  });

  it("shows the account count", () => {
    renderView({
      accounts: [
        makeAccount({ id: "1" }),
        makeAccount({ id: "2" }),
        makeAccount({ id: "3" }),
      ],
    });
    expect(
      screen.getByText(ACCOUNTS_PAGE_COPY.configuredCount(3)),
    ).toBeDefined();
  });

  it("shows the recurring expense count", () => {
    renderView({
      expenses: [makeExpense({ id: "1" }), makeExpense({ id: "2" })],
    });
    expect(
      screen.getByText(ACCOUNTS_PAGE_COPY.configuredCount(2)),
    ).toBeDefined();
  });

  it("counts expenses without an amount this month as missing", () => {
    renderView({
      expenseAmounts: { "1": 150 },
      expenses: [
        makeExpense({ id: "1" }),
        makeExpense({ id: "2" }),
        makeExpense({ id: "3" }),
      ],
    });
    expect(
      screen.getByText(ACCOUNTS_PAGE_COPY.recurringExpensesSublabel(2)),
    ).toBeDefined();
  });

  it("lists each account with its tier", () => {
    renderView({
      accounts: [
        makeAccount({
          id: "1",
          name: "Fidelity 401k",
          tier: ReconciliationAccountTier.Investment,
        }),
      ],
    });
    const list = screen.getByRole("list", {
      name: ACCOUNTS_PAGE_COPY.accountsLabel,
    });
    expect(list.textContent).toContain("Fidelity 401k");
    expect(list.textContent).toContain(
      ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.Investment],
    );
  });

  it("lists each recurring expense", () => {
    renderView({ expenses: [makeExpense({ name: "Internet" })] });
    const list = screen.getByRole("list", {
      name: ACCOUNTS_PAGE_COPY.recurringExpensesLabel,
    });
    expect(list.textContent).toContain("Internet");
  });

  it("shows the empty state when there are no accounts", () => {
    renderView();
    expect(
      screen.getByText(ACCOUNTS_PAGE_COPY.emptyStateHeading),
    ).toBeDefined();
  });

  it("hides the empty state when accounts are populated", () => {
    renderView({ accounts: [makeAccount()] });
    expect(screen.queryByText(ACCOUNTS_PAGE_COPY.emptyStateHeading)).toBeNull();
  });

  it("calls onAddAccount when the add account button is clicked", () => {
    const onAddAccount = vi.fn();
    renderView({ onAddAccount });
    fireEvent.click(screen.getByText(ACCOUNTS_PAGE_COPY.addAccountButton));
    expect(onAddAccount).toHaveBeenCalledTimes(1);
  });

  it("shows an account's target float next to its tier", () => {
    renderView({ accounts: [makeAccount({ targetFloat: 2000 })] });
    const list = screen.getByRole("list", {
      name: ACCOUNTS_PAGE_COPY.accountsLabel,
    });
    expect(list.textContent).toContain(currencyFormatter.format(2000));
  });

  it("lists recurring expenses when there are no accounts", () => {
    renderView({ accounts: [], expenses: [makeExpense()] });
    expect(
      screen.getByRole("list", {
        name: ACCOUNTS_PAGE_COPY.recurringExpensesLabel,
      }),
    ).toBeDefined();
  });

  it("shows the loading message instead of the empty state while loading", () => {
    renderView({ isLoading: true });
    expect(screen.getByText(ACCOUNTS_PAGE_COPY.loading)).toBeDefined();
    expect(screen.queryByText(ACCOUNTS_PAGE_COPY.emptyStateHeading)).toBeNull();
  });

  it("shows the load error instead of the empty state when loading fails", () => {
    renderView({ hasError: true });
    expect(screen.getByRole("alert").textContent).toBe(
      ACCOUNTS_PAGE_COPY.loadError,
    );
    expect(screen.queryByText(ACCOUNTS_PAGE_COPY.emptyStateHeading)).toBeNull();
  });
});
