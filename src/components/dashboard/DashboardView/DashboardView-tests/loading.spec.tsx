import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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
} from "@/components/dashboard/DashboardView/fixtures";
import { DASHBOARD_WAIT_MS } from "@/components/dashboard/DashboardView/use-dashboard-hold";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderView(overrides: Partial<DashboardViewProps> = {}) {
  render(<DashboardView {...makeDashboardProps(overrides)} />);
}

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
    expect(screen.getAllByRole("link")).toHaveLength(9);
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

  it("holds the cells of every Ledger card while the Ledgers load past the wait", () => {
    vi.useFakeTimers();
    renderView({
      ledgers: {
        ...makeDashboardProps().ledgers,
        ledgers: [],
        status: "loading",
        transactions: [],
      },
    });
    act(() => {
      vi.advanceTimersByTime(DASHBOARD_WAIT_MS);
    });
    expect(
      [
        APP_SHELL_COPY.linkLedgers,
        COPY.ledgerBalances,
        COPY.recentTransactions,
      ].map((title) =>
        screen.queryByRole("status", {
          name: DASHBOARD_CARD_COPY.loading(title),
        }),
      ),
    ).not.toContain(null);
  });

  it("holds Recent Transactions' tall cell while the Ledgers load past the wait", () => {
    vi.useFakeTimers();
    renderView({
      ledgers: {
        ...makeDashboardProps().ledgers,
        ledgers: [],
        status: "loading",
        transactions: [],
      },
    });
    act(() => {
      vi.advanceTimersByTime(DASHBOARD_WAIT_MS);
    });
    expect(
      screen
        .getByRole("status", {
          name: DASHBOARD_CARD_COPY.loading(COPY.recentTransactions),
        })
        .closest("[data-slot=card]")?.className,
    ).toContain("lg:row-span-2");
  });

  it("leaves out Ledger Balances once one Ledger is known, while the transactions load", () => {
    vi.useFakeTimers();
    renderView({
      ledgers: {
        ...makeDashboardProps().ledgers,
        ledgers: [makeDashboardLedger()],
        status: "loading",
        transactions: [],
      },
    });
    act(() => {
      vi.advanceTimersByTime(DASHBOARD_WAIT_MS);
    });
    expect(
      screen.queryByRole("status", {
        name: DASHBOARD_CARD_COPY.loading(COPY.ledgerBalances),
      }),
    ).toBeNull();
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
