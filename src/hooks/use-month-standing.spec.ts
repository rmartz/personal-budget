import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMonthStanding } from "@/hooks/use-month-standing";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import {
  makeClosedMonth,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";

const mocks = vi.hoisted(() => ({
  accounts: vi.fn(),
  reconciliation: vi.fn(),
  stored: vi.fn(),
}));

vi.mock("@/hooks/use-reconciliation", () => ({
  useReconciliation: (...args: unknown[]): unknown => {
    mocks.reconciliation(...args);
    return {
      accounts: mocks.accounts(),
      cardsRefreshFailed: false,
      error: undefined,
      isLoading: false,
      outcome: undefined,
    };
  },
}));

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: (_uid: string, month: string): unknown =>
    mocks.stored(month),
}));

function storeMonths(months: Record<string, Reconciliation>) {
  mocks.stored.mockImplementation((month: string) => ({
    data: months[month] ?? null,
    error: undefined,
    isLoading: false,
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 18, 12));
  mocks.accounts.mockReturnValue([]);
  storeMonths({});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("useMonthStanding", () => {
  it("works this month out from its stored inputs", () => {
    storeMonths({
      "2026-12": makeReconciliation({ accountBalances: { checking: 815 } }),
    });
    renderHook(() => useMonthStanding("uid-1"));
    expect(mocks.reconciliation).toHaveBeenCalledWith(
      "uid-1",
      "2026-12",
      expect.objectContaining({ accountBalances: { checking: 815 } }),
    );
  });

  it("gives last month as it closed", () => {
    const closed = makeClosedMonth();
    storeMonths({ "2026-11": makeReconciliation({ closed }) });
    const { result } = renderHook(() => useMonthStanding("uid-1"));
    expect(result.current.lastClosed).toBe(closed);
  });

  it("says when last month's snapshot can't be read", () => {
    storeMonths({ "2026-11": makeReconciliation({ closedUnreadable: true }) });
    const { result } = renderHook(() => useMonthStanding("uid-1"));
    expect(result.current.isLastUnavailable).toBe(true);
  });

  it("doesn't count an investment-tier account as cash", () => {
    mocks.accounts.mockReturnValue([
      { id: "a", name: "401k", tier: ReconciliationAccountTier.Investment },
    ]);
    const { result } = renderHook(() => useMonthStanding("uid-1"));
    expect(result.current.hasCashAccounts).toBe(false);
  });
});
