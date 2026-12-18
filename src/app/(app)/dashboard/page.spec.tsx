import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import DashboardPage from "@/app/(app)/dashboard/page";
import { DASHBOARD_VIEW_COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import {
  makeDashboardLedger,
  makeOutcome,
} from "@/components/dashboard/DashboardView/fixtures";
import { makeInvestmentsSummaryData } from "@/lib/reconciliation/fixtures";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), ledgers: vi.fn() }));

vi.mock("@/hooks/use-auth", () => ({ useAuth: (): unknown => mocks.auth() }));
vi.mock("@/hooks/use-ledgers", () => ({
  useLedgers: (): unknown => mocks.ledgers(),
}));
vi.mock("@/hooks/use-all-funded-savings-goals", () => ({
  useAllFundedSavingsGoals: () => ({ goals: [], isLoading: false }),
}));
vi.mock("@/hooks/use-annuities", () => ({
  useAnnuities: () => ({ annuities: [], isLoading: false }),
}));
vi.mock("@/hooks/use-investments-summary", () => ({
  useInvestmentsSummary: () => ({
    ...makeInvestmentsSummaryData(),
    isLoading: false,
    loadFailed: false,
    refreshFailed: false,
  }),
}));
vi.mock("@/hooks/use-month-standing", () => ({
  useMonthStanding: () => ({
    hasCashAccounts: true,
    isLastUnavailable: false,
    isLoading: false,
    lastMonth: "2026-11",
    outcome: makeOutcome(),
    refreshFailed: false,
  }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({
    isLoading: false,
    reconciliationAccounts: [],
  }),
}));
vi.mock("@/hooks/use-reconciliation-expenses", () => ({
  useReconciliationExpenses: () => ({
    isLoading: false,
    reconciliationExpenses: [],
  }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function signIn() {
  mocks.auth.mockReturnValue({ loading: false, user: { uid: "uid-1" } });
}

describe("DashboardPage", () => {
  it("keeps the last ledgers when a refetch fails", () => {
    signIn();
    mocks.ledgers.mockReturnValue({
      error: new Error("offline"),
      isLoading: false,
      ledgers: [
        makeDashboardLedger({ cashBalance: 640, investmentBalance: 0 }),
      ],
    });
    render(<DashboardPage />);
    expect(screen.getByText("$640.00")).toBeDefined();
  });

  it("reports ledgers that never loaded instead of none", () => {
    signIn();
    mocks.ledgers.mockReturnValue({
      error: new Error("offline"),
      isLoading: false,
      ledgers: [],
    });
    render(<DashboardPage />);
    expect(screen.getByRole("alert")).toBeDefined();
    expect(screen.queryByText(DASHBOARD_VIEW_COPY.noLedgers)).toBeNull();
  });

  it("shows nothing until the user is known", () => {
    mocks.auth.mockReturnValue({ loading: true, user: null });
    mocks.ledgers.mockReturnValue({
      error: null,
      isLoading: false,
      ledgers: [],
    });
    const { container } = render(<DashboardPage />);
    expect(container.textContent).toBe("");
  });
});
