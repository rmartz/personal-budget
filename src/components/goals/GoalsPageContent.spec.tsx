import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalsPageContent } from "@/components/goals/GoalsPageContent";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

const navigation = vi.hoisted(() => ({ search: "" }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/goals",
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: { uid: "user-1" }, loading: false }),
}));

vi.mock("@/hooks/use-ledgers", () => ({
  useLedgers: () => ({ ledgers: [{ id: "ledger-1", name: "Primary" }] }),
}));

const goals: FundedSavingsGoal[] = [
  {
    id: "open",
    ledgerId: "ledger-1",
    name: "Emergency Fund",
    targetAmount: 5000,
    fundedAmount: 1000,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
  },
  {
    id: "closed",
    ledgerId: "ledger-1",
    name: "Concert",
    targetAmount: 150,
    fundedAmount: 150,
    owedAmount: 0,
    priority: 2,
    purchases: [],
    closedPeriods: [],
    closedAt: "2026-02-20",
  },
];

vi.mock("@/hooks/use-all-funded-savings-goals", () => ({
  useAllFundedSavingsGoals: () => ({ goals, isLoading: false }),
}));

// New goal reads the ledger it will start on (#1115).
vi.mock("@/hooks/use-funded-savings-goals", () => ({
  useFundedSavingsGoals: () => ({
    available: undefined,
    records: [],
    transactions: [],
  }),
}));

afterEach(cleanup);
beforeEach(() => {
  navigation.search = "";
  vi.restoreAllMocks();
});

describe("GoalsPageContent — tab in the URL", () => {
  it("opens the tab the URL names", () => {
    navigation.search = "status=closed";
    render(<GoalsPageContent />);
    expect(screen.getByText("Concert")).toBeDefined();
  });

  it("puts the picked tab in the URL", () => {
    const replaceState = vi.spyOn(window.history, "replaceState");
    render(<GoalsPageContent />);
    fireEvent.click(
      screen.getByRole("tab", { name: GOALS_LIST_COPY.closedTab(1) }),
    );
    expect(replaceState).toHaveBeenCalledWith(null, "", "/goals?status=closed");
  });
});
