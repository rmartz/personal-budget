import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import {
  DashboardView,
  type DashboardViewProps,
} from "@/components/dashboard/DashboardView";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import {
  makeDashboardLedger,
  makeDashboardProps,
  makeDashboardTransaction,
  makeLedgersCardProps,
} from "@/components/dashboard/DashboardView/fixtures";
import { OVERSPENT_LABEL_COPY } from "@/components/ledgers/copy";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

afterEach(cleanup);

function renderView(overrides: Partial<DashboardViewProps> = {}) {
  render(<DashboardView {...makeDashboardProps(overrides)} />);
}

/** The card a link titled `name` stretches over. */
function card(name: string): HTMLElement {
  const link = screen.getByRole("link", { name });
  const element = link.closest<HTMLElement>("[data-slot=card]");
  if (element === null) throw new Error(`No card for ${name}`);
  return element;
}

const SINGLE = makeLedgersCardProps({
  ledgers: [makeDashboardLedger({ id: "solo" })],
});

describe("DashboardView Ledgers card", () => {
  it("shows the ledgers' total", () => {
    renderView();
    expect(
      within(card(APP_SHELL_COPY.linkLedgers)).getByText("$2,300.00"),
    ).toBeDefined();
  });

  it("shows the month's change", () => {
    renderView();
    expect(screen.getByText(COPY.monthChange("+$1,315.50"))).toBeDefined();
  });

  it("shows the month's money in and out", () => {
    renderView();
    expect(
      screen.getByText(COPY.monthInOut("$1,500.00", "$184.50")),
    ).toBeDefined();
  });

  it("gives a month of net spending its minus sign", () => {
    renderView({
      ledgers: makeLedgersCardProps({
        transactions: [
          makeDashboardTransaction({
            amount: 40,
            type: BudgetLedgerTransactionType.Expense,
          }),
        ],
      }),
    });
    expect(screen.getByText(COPY.monthChange("−$40.00"))).toBeDefined();
  });

  it("is the one ledger's Transactions, linking to it", () => {
    renderView({ ledgers: SINGLE });
    const link = screen.getByRole("link", {
      name: APP_SHELL_COPY.linkTransactions,
    });
    expect(link.getAttribute("href")).toBe("/ledgers/solo");
  });

  it("never says Ledgers to someone with one ledger", () => {
    renderView({ ledgers: SINGLE });
    expect(
      screen.queryByRole("link", { name: APP_SHELL_COPY.linkLedgers }),
    ).toBeNull();
  });

  it("is the Ledgers list with several ledgers", () => {
    renderView();
    const link = screen.getByRole("link", { name: APP_SHELL_COPY.linkLedgers });
    expect(link.getAttribute("href")).toBe("/ledgers");
  });
});

describe("DashboardView Ledger Balances card", () => {
  const OVERSPENT = makeLedgersCardProps({
    ledgers: [
      makeDashboardLedger({ cashBalance: 900, id: "a", name: "Groceries" }),
      makeDashboardLedger({ cashBalance: -130, id: "b", name: "Car" }),
      makeDashboardLedger({ cashBalance: 2500, id: "c", name: "Savings" }),
    ],
  });

  it("puts a negative ledger first, then the rest by balance", () => {
    renderView({ ledgers: OVERSPENT });
    expect(
      within(card(COPY.ledgerBalances))
        .getAllByRole("listitem")
        .map((row) => row.firstChild?.textContent),
    ).toEqual([`Car${OVERSPENT_LABEL_COPY.label}`, "Savings", "Groceries"]);
  });

  it("shows a negative ledger's balance in red", () => {
    renderView({ ledgers: OVERSPENT });
    expect(screen.getByText("−$130.00").className).toContain(
      "text-destructive",
    );
  });

  it("gives a positive balance no tone", () => {
    renderView({ ledgers: OVERSPENT });
    expect(screen.getByText("$900.00").className).not.toContain(
      "text-destructive",
    );
  });

  it("flags no ledger when none is negative", () => {
    renderView();
    expect(screen.queryByText(OVERSPENT_LABEL_COPY.label)).toBeNull();
  });

  it("counts the ledgers past the first five", () => {
    renderView({
      ledgers: makeLedgersCardProps({
        ledgers: Array.from({ length: 7 }, (_, i) =>
          makeDashboardLedger({ id: String(i), name: `Ledger ${String(i)}` }),
        ),
      }),
    });
    expect(screen.getByText(COPY.moreLedgers(2))).toBeDefined();
  });

  it("is left out with one ledger", () => {
    renderView({ ledgers: SINGLE });
    expect(
      screen.queryByRole("link", { name: COPY.ledgerBalances }),
    ).toBeNull();
  });
});

describe("DashboardView Recent Transactions card", () => {
  it("labels each transaction with its ledger when there are several", () => {
    renderView();
    expect(
      within(card(COPY.recentTransactions)).getByText(/· Car$/),
    ).toBeDefined();
  });

  it("links to the one ledger when there is only one", () => {
    renderView({ ledgers: SINGLE });
    expect(
      screen
        .getByRole("link", { name: COPY.recentTransactions })
        .getAttribute("href"),
    ).toBe("/ledgers/solo");
  });

  it("shows which way a move between cash and investments went", () => {
    renderView({
      ledgers: makeLedgersCardProps({
        transactions: [
          makeDashboardTransaction({
            amount: 0,
            description: "Rebalanced",
            investedChange: -250,
            kind: "investmentMove",
          }),
        ],
      }),
    });
    expect(screen.getByText(COPY.moveToCash("$250.00"))).toBeDefined();
  });

  it("says when there are no transactions yet", () => {
    renderView({ ledgers: makeLedgersCardProps({ transactions: [] }) });
    expect(screen.getByText(COPY.noTransactions)).toBeDefined();
  });

  it("says when the transactions couldn't be loaded", () => {
    renderView({ ledgers: makeLedgersCardProps({ transactions: undefined }) });
    expect(screen.getByText(COPY.transactionsUnavailable)).toBeDefined();
  });

  it("is left out for someone with no ledgers", () => {
    renderView({
      ledgers: makeLedgersCardProps({ ledgers: [], transactions: [] }),
    });
    expect(
      screen.queryByRole("link", { name: COPY.recentTransactions }),
    ).toBeNull();
  });
});
