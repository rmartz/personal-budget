import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";

vi.mock("./use-investment-accounts", () => ({
  useInvestmentAccounts: vi.fn(),
}));
vi.mock("./use-reconciliation-posture", () => ({
  useReconciliationPosture: vi.fn(),
}));
vi.mock("./use-ledger-month-figures", () => ({
  useLedgerMonthFigures: vi.fn(),
}));

import { useInvestmentAccounts } from "./use-investment-accounts";
import { useInvestmentsSummary } from "./use-investments-summary";
import { useLedgerMonthFigures } from "./use-ledger-month-figures";
import { useReconciliationPosture } from "./use-reconciliation-posture";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 2, 15));
  vi.mocked(useInvestmentAccounts).mockReturnValue({
    accounts: [],
    isLoading: false,
    error: undefined,
  });
  vi.mocked(useReconciliationPosture).mockReturnValue({
    posture: Posture.Aggressive,
    isLoading: false,
    error: undefined,
  });
  vi.mocked(useLedgerMonthFigures).mockReturnValue({
    ledgerFigures: [],
    isLoading: false,
    error: null,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useInvestmentsSummary", () => {
  it("requests the current local month's ledger figures", () => {
    renderHook(() => useInvestmentsSummary("uid-1"));
    expect(vi.mocked(useLedgerMonthFigures)).toHaveBeenCalledWith(
      "uid-1",
      "2026-03",
    );
  });

  it("is loading while any input is loading", () => {
    vi.mocked(useReconciliationPosture).mockReturnValue({
      posture: Posture.Aggressive,
      isLoading: true,
      error: undefined,
    });
    const { result } = renderHook(() => useInvestmentsSummary("uid-1"));
    expect(result.current.isLoading).toBe(true);
  });

  it("surfaces an input's error", () => {
    const failure = new Error("Ledger figures request failed: 500");
    vi.mocked(useLedgerMonthFigures).mockReturnValue({
      ledgerFigures: [],
      isLoading: false,
      error: failure,
    });
    const { result } = renderHook(() => useInvestmentsSummary("uid-1"));
    expect(result.current.error).toBe(failure);
  });

  it("computes the summary from the ledger figures", () => {
    vi.mocked(useLedgerMonthFigures).mockReturnValue({
      ledgerFigures: [
        {
          cashBalance: 1000,
          cashCap: 1000,
          investmentBalance: 640,
          ledgerId: "ledger-1",
          ledgerName: "Primary",
          monthlyInvestmentTarget: 140,
        },
      ],
      isLoading: false,
      error: null,
    });
    const { result } = renderHook(() => useInvestmentsSummary("uid-1"));
    expect(result.current.summary.recommendedAmount).toBe(140);
  });
});
