import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import { DASHBOARD_CARD_COPY } from "@/components/dashboard/DashboardCard/DashboardCard.copy";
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
import { LEDGER_BALANCES_SHOWN } from "@/components/dashboard/DashboardView/LedgerBalancesCard";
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
    expect(
      screen.getByText(COPY.monthNet({ amount: "$1,315.50", net: 1315.5 })),
    ).toBeDefined();
  });

  it("shows the month's money in and out", () => {
    renderView();
    expect(
      screen.getByText(
        COPY.monthInOut({ deposits: "$1,500.00", spending: "$184.50" }),
      ),
    ).toBeDefined();
  });

  it("shows a month of net spending as a positive Net out", () => {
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
    expect(
      screen.getByText(COPY.monthNet({ amount: "$40.00", net: -40 })),
    ).toBeDefined();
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

  function manyLedgers(count: number) {
    return makeLedgersCardProps({
      ledgers: Array.from({ length: count }, (_, i) =>
        makeDashboardLedger({ id: String(i), name: `Ledger ${String(i)}` }),
      ),
    });
  }

  it("counts the ledgers past the ones it lists", () => {
    renderView({ ledgers: manyLedgers(LEDGER_BALANCES_SHOWN + 2) });
    expect(screen.getByText(COPY.moreLedgers({ count: 2 }))).toBeDefined();
  });

  it("counts none when it lists every ledger", () => {
    renderView({ ledgers: manyLedgers(LEDGER_BALANCES_SHOWN) });
    // No count line at all, not even "0 more".
    expect(
      [0, 1].map((count) =>
        within(card(COPY.ledgerBalances)).queryByText(
          COPY.moreLedgers({ count }),
        ),
      ),
    ).toEqual([null, null]);
  });

  it("lists every ledger when there are no more than it shows", () => {
    renderView({ ledgers: manyLedgers(LEDGER_BALANCES_SHOWN) });
    expect(
      within(card(COPY.ledgerBalances)).getAllByRole("listitem"),
    ).toHaveLength(LEDGER_BALANCES_SHOWN);
  });

  it("lists the most negative ledger first, ahead of every positive one", () => {
    renderView({
      ledgers: makeLedgersCardProps({
        ledgers: [
          ...Array.from({ length: LEDGER_BALANCES_SHOWN }, (_, i) =>
            makeDashboardLedger({
              cashBalance: 1000 + i,
              id: `p${String(i)}`,
              name: `Positive ${String(i)}`,
            }),
          ),
          makeDashboardLedger({ cashBalance: -20, id: "n1", name: "Short" }),
          makeDashboardLedger({ cashBalance: -300, id: "n2", name: "Shorter" }),
        ],
      }),
    });
    expect(
      within(card(COPY.ledgerBalances))
        .getAllByRole("listitem")
        .slice(0, 2)
        .map((row) => row.firstChild?.firstChild?.textContent),
    ).toEqual(["Shorter", "Short"]);
  });

  it("is left out with one ledger", () => {
    renderView({ ledgers: SINGLE });
    expect(
      screen.queryByRole("link", { name: COPY.ledgerBalances }),
    ).toBeNull();
  });
});

describe("DashboardView Ledger cards that failed to load", () => {
  it("leaves out the other Ledger cards beside the Ledgers error", () => {
    renderView({
      ledgers: makeLedgersCardProps({
        ledgers: [],
        status: "error",
        transactions: [],
      }),
    });
    expect(
      [COPY.ledgerBalances, COPY.recentTransactions].map((name) =>
        screen.queryByRole("link", { name }),
      ),
    ).toEqual([null, null]);
  });
});

describe("DashboardView Ledger cards out of date", () => {
  it.each([
    APP_SHELL_COPY.linkLedgers,
    COPY.ledgerBalances,
    COPY.recentTransactions,
  ])("notes it on %s", (title) => {
    renderView({ ledgers: makeLedgersCardProps({ isOutOfDate: true }) });
    expect(
      within(card(title)).getByText(DASHBOARD_CARD_COPY.outOfDate),
    ).toBeDefined();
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

  it("spans two rows beside the Ledger Balances card", () => {
    renderView();
    expect(card(COPY.recentTransactions).className).toContain("lg:row-span-2");
  });

  it("runs the full width of two columns under the Ledger Balances card", () => {
    renderView();
    expect(card(COPY.recentTransactions).className).toContain("sm:col-span-2");
  });

  it("spans two rows with one ledger", () => {
    renderView({ ledgers: SINGLE });
    expect(card(COPY.recentTransactions).className).toContain("lg:row-span-2");
  });

  it("sits beside the Ledgers card on two columns with one ledger", () => {
    renderView({ ledgers: SINGLE });
    expect(card(COPY.recentTransactions).className).not.toContain(
      "sm:col-span-2",
    );
  });

  it.each([
    ["has none yet", []],
    ["couldn't load them", undefined],
  ])("takes one cell when it %s", (_, transactions) => {
    renderView({ ledgers: makeLedgersCardProps({ transactions }) });
    expect(card(COPY.recentTransactions).className).not.toMatch(/span-2/);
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
