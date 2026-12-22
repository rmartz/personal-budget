import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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
import { DASHBOARD_WAIT_MS } from "@/components/dashboard/DashboardView/use-dashboard-hold";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderView(overrides: Partial<DashboardViewProps> = {}) {
  render(<DashboardView {...makeDashboardProps(overrides)} />);
}

const SINGLE = makeLedgersCardProps({
  ledgers: [makeDashboardLedger({ id: "solo" })],
});

describe("DashboardView ledgers card", () => {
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

  it("shows the month's money in and out", () => {
    renderView();
    expect(
      screen.getByText(COPY.monthActivity("$1,500.00", "$184.50")),
    ).toBeDefined();
  });

  it("labels each recent transaction with its ledger when there are several", () => {
    renderView();
    const recent = screen.getByRole("region", {
      name: COPY.recentTransactions,
    });
    expect(within(recent).getByText(/· Car$/)).toBeDefined();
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

  it("says when the transactions couldn't be loaded", () => {
    renderView({ ledgers: makeLedgersCardProps({ transactions: undefined }) });
    expect(screen.getByText(COPY.transactionsUnavailable)).toBeDefined();
  });
});

describe("DashboardView loading", () => {
  it("holds every card while one area is still loading", () => {
    renderView({
      goals: { ...makeDashboardProps().goals, status: "loading" },
    });
    expect(screen.getByRole("status", { name: COPY.loading })).toBeDefined();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("shows every card together once all have loaded", () => {
    renderView();
    expect(screen.queryByRole("status", { name: COPY.loading })).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(7);
  });

  it("doesn't hold the page for an area that failed", () => {
    renderView({ goals: { goals: [], status: "error" } });
    expect(screen.queryByRole("status", { name: COPY.loading })).toBeNull();
  });

  it("stops holding the rest for a slow area after the wait", () => {
    vi.useFakeTimers();
    renderView({
      goals: { ...makeDashboardProps().goals, status: "loading" },
    });
    act(() => {
      vi.advanceTimersByTime(DASHBOARD_WAIT_MS);
    });
    expect(screen.queryByRole("status", { name: COPY.loading })).toBeNull();
  });

  it("never holds the cards again once they have shown", () => {
    const { rerender } = render(<DashboardView {...makeDashboardProps()} />);
    rerender(
      <DashboardView
        {...makeDashboardProps({
          reconcile: { ...makeDashboardProps().reconcile, status: "loading" },
        })}
      />,
    );
    expect(screen.queryByRole("status", { name: COPY.loading })).toBeNull();
  });
});
