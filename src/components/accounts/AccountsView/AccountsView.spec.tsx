import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AccountsView,
  type AccountsViewProps,
} from "@/components/accounts/AccountsView";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { PRIMARY_ACCOUNT_FIELD_COPY } from "@/components/accounts/PrimaryAccountField";
import { PAGE_BREADCRUMB_COPY } from "@/components/breadcrumb/PageBreadcrumb";
import { formatIsoMonthLong } from "@/lib/dates";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { currencyFormatter } from "@/lib/formatters";

afterEach(cleanup);

function makeAccount(
  overrides: Partial<ReconciliationAccount> = {},
): ReconciliationAccount {
  return {
    id: "account-1",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
    ...overrides,
  };
}

function renderView(props: Partial<AccountsViewProps> = {}) {
  return render(
    <AccountsView
      accounts={[]}
      balances={{}}
      currentMonth="2026-12"
      onAddAccount={() => undefined}
      onAddCreditCard={() => undefined}
      onDeleteAccount={() => undefined}
      onEditAccount={() => undefined}
      onPrimaryAccountChange={() => Promise.resolve()}
      onUpdateBalance={() => undefined}
      {...props}
    />,
  );
}

describe("AccountsView", () => {
  it("has a breadcrumb back to the dashboard", () => {
    renderView();
    expect(
      screen.getByRole("navigation", { name: PAGE_BREADCRUMB_COPY.navLabel })
        .textContent,
    ).toBe(`${PAGE_BREADCRUMB_COPY.dashboard} / ${ACCOUNTS_PAGE_COPY.title}`);
  });

  it("shows the Accounts title as an h1 heading", () => {
    renderView();
    expect(
      screen.getByRole("heading", { level: 1, name: ACCOUNTS_PAGE_COPY.title }),
    ).toBeDefined();
  });

  it("shows the page description", () => {
    renderView();
    expect(screen.getByText(ACCOUNTS_PAGE_COPY.tagline)).toBeDefined();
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

  it("counts only the account types the user has, most liquid first", () => {
    renderView({
      accounts: [
        makeAccount({ id: "1", tier: ReconciliationAccountTier.LongTerm }),
        makeAccount({ id: "2", tier: ReconciliationAccountTier.Reserve }),
        makeAccount({ id: "3", tier: ReconciliationAccountTier.ShortTerm }),
        makeAccount({ id: "4", tier: ReconciliationAccountTier.ShortTerm }),
      ],
    });
    expect(
      screen.getByText(
        ACCOUNTS_PAGE_COPY.accountsSublabel([
          { count: 2, tier: ReconciliationAccountTier.ShortTerm },
          { count: 1, tier: ReconciliationAccountTier.Reserve },
          { count: 1, tier: ReconciliationAccountTier.LongTerm },
        ]),
      ),
    ).toBeDefined();
  });

  it("shows no type counts without accounts", () => {
    const { container } = renderView({ accounts: [] });
    expect(container.textContent).toContain(
      `${ACCOUNTS_PAGE_COPY.configuredCount(0)}${ACCOUNTS_PAGE_COPY.emptyStateHeading}`,
    );
  });

  it("lists each account with its tier", () => {
    renderView({
      accounts: [
        makeAccount({
          id: "1",
          name: "Rearguard Money Market",
          tier: ReconciliationAccountTier.LongTerm,
        }),
      ],
    });
    const list = screen.getByRole("list", {
      name: ACCOUNTS_PAGE_COPY.accountsLabel,
    });
    expect(list.textContent).toContain("Rearguard Money Market");
    expect(list.textContent).toContain(
      ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.LongTerm],
    );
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

  it("opens Add credit card from beside the page title (#1079)", () => {
    const onAddCreditCard = vi.fn();
    renderView({ onAddCreditCard });
    fireEvent.click(screen.getByText(ACCOUNTS_PAGE_COPY.addCreditCardButton));
    expect(onAddCreditCard).toHaveBeenCalledOnce();
  });

  it("puts Add credit card in the page title's row (#1079)", () => {
    renderView();
    expect(
      screen.getByText(ACCOUNTS_PAGE_COPY.addCreditCardButton).parentElement
        ?.parentElement,
    ).toBe(
      screen.getByRole("heading", { level: 1 }).parentElement?.parentElement,
    );
  });

  // Add account is the page's main action, so it is primary whether or not
  // there are accounts yet.
  it.each([
    ["no accounts", []],
    ["accounts", [makeAccount()]],
  ])("styles Add account as primary with %s", (_, accounts) => {
    renderView({ accounts });
    const button = screen.getByRole("button", {
      name: ACCOUNTS_PAGE_COPY.addAccountButton,
    });
    expect(button.className.includes("bg-primary")).toBe(true);
  });

  it("styles Add credit card as outline", () => {
    renderView({ accounts: [makeAccount()] });
    const button = screen.getByRole("button", {
      name: ACCOUNTS_PAGE_COPY.addCreditCardButton,
    });
    expect(button.className.includes("bg-primary")).toBe(false);
  });

  it.each([
    ["no accounts", []],
    ["accounts", [makeAccount()]],
  ])("offers one add account button with %s", (_, accounts) => {
    renderView({ accounts });
    expect(
      screen.getAllByRole("button", {
        name: ACCOUNTS_PAGE_COPY.addAccountButton,
      }).length,
    ).toBe(1);
  });

  it("shows the type, balance and reserve under the name", () => {
    renderView({
      accounts: [makeAccount({ targetFloat: 1000 })],
      balances: { "account-1": { amount: 4257, month: "2026-12" } },
    });
    const list = screen.getByRole("list", {
      name: ACCOUNTS_PAGE_COPY.accountsLabel,
    });
    expect(list.textContent).toContain(
      `${ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm]}${ACCOUNTS_PAGE_COPY.detailSeparator}${currencyFormatter.format(4257)} ${ACCOUNTS_PAGE_COPY.reserve(currencyFormatter.format(1000))}`,
    );
  });

  it("shows only the type and balance when no reserve is set", () => {
    renderView({ accounts: [makeAccount()] });
    const list = screen.getByRole("list", {
      name: ACCOUNTS_PAGE_COPY.accountsLabel,
    });
    expect(list.textContent).toContain(
      `${ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm]}${ACCOUNTS_PAGE_COPY.detailSeparator}${ACCOUNTS_PAGE_COPY.noBalance}`,
    );
  });

  it("explains last month's balance in a tooltip, at full strength", () => {
    renderView({
      accounts: [makeAccount({ targetFloat: 1000 })],
      balances: { "account-1": { amount: 4257, month: "2026-11" } },
    });
    const trigger = screen.getByRole("button", {
      name: `${currencyFormatter.format(4257)} ${ACCOUNTS_PAGE_COPY.recentBalanceNote}`,
    });
    expect(trigger.className).not.toContain("opacity-60");
  });

  it("fades a balance two months old, with a tooltip", () => {
    renderView({
      accounts: [makeAccount({ targetFloat: 1000 })],
      balances: { "account-1": { amount: 4257, month: "2026-10" } },
    });
    const trigger = screen.getByRole("button", {
      name: `${currencyFormatter.format(4257)} ${ACCOUNTS_PAGE_COPY.staleBalanceNote(formatIsoMonthLong("2026-10"))}`,
    });
    expect(trigger.className).toContain("opacity-60");
  });

  it("shows this month's balance without a tooltip", () => {
    renderView({
      accounts: [makeAccount({ targetFloat: 1000 })],
      balances: { "account-1": { amount: 4257, month: "2026-12" } },
    });
    expect(screen.queryByRole("button", { name: /4,257/ })).toBeNull();
  });

  it("calls onEditAccount with the account of the clicked row", () => {
    const onEditAccount = vi.fn();
    const savings = makeAccount({ id: "2", name: "Alley Savings" });
    renderView({ accounts: [makeAccount(), savings], onEditAccount });
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNTS_PAGE_COPY.editAriaLabel("Alley Savings"),
      }),
    );
    expect(onEditAccount).toHaveBeenCalledExactlyOnceWith(savings);
  });

  it("calls onUpdateBalance with the account of the clicked row", () => {
    const onUpdateBalance = vi.fn();
    const savings = makeAccount({ id: "2", name: "Alley Savings" });
    renderView({
      accounts: [makeAccount(), savings],
      canUpdateBalance: true,
      onUpdateBalance,
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
          isRecorded: false,
          name: "Alley Savings",
        }),
      }),
    );
    expect(onUpdateBalance).toHaveBeenCalledExactlyOnceWith(savings);
  });

  it("offers to update a balance already recorded this month", () => {
    renderView({
      accounts: [makeAccount()],
      recordedAccountIds: new Set(["account-1"]),
    });
    expect(
      screen.getByRole("button", {
        name: ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
          isRecorded: true,
          name: "Pursue Checking",
        }),
      }).textContent,
    ).toBe(ACCOUNTS_PAGE_COPY.balanceActionButton({ isRecorded: true }));
  });

  it("offers to record a balance not yet recorded this month", () => {
    renderView({ accounts: [makeAccount()] });
    expect(
      screen.getByRole("button", {
        name: ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
          isRecorded: false,
          name: "Pursue Checking",
        }),
      }).textContent,
    ).toBe(ACCOUNTS_PAGE_COPY.balanceActionButton({ isRecorded: false }));
  });

  it("disables Update balance until this month's balances are loaded", () => {
    renderView({ accounts: [makeAccount()] });
    expect(
      screen
        .getByRole("button", {
          name: ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
            isRecorded: false,
            name: "Pursue Checking",
          }),
        })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("calls onDeleteAccount with the account of the clicked row", () => {
    const onDeleteAccount = vi.fn();
    const savings = makeAccount({ id: "2", name: "Alley Savings" });
    renderView({ accounts: [makeAccount(), savings], onDeleteAccount });
    fireEvent.click(
      screen.getByRole("button", {
        name: ACCOUNTS_PAGE_COPY.deleteAriaLabel("Alley Savings"),
      }),
    );
    expect(onDeleteAccount).toHaveBeenCalledExactlyOnceWith(savings);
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

describe("AccountsView — the Primary account (#1212)", () => {
  it("offers to choose it when there is an Everyday account", () => {
    renderView({ accounts: [makeAccount()] });
    expect(
      screen.getByLabelText(PRIMARY_ACCOUNT_FIELD_COPY.label),
    ).toBeDefined();
  });

  it("doesn't offer it with no Everyday account to choose", () => {
    renderView({
      accounts: [makeAccount({ tier: ReconciliationAccountTier.Reserve })],
    });
    expect(
      screen.queryByLabelText(PRIMARY_ACCOUNT_FIELD_COPY.label),
    ).toBeNull();
  });
});
