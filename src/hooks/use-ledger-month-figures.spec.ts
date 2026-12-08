import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import * as ledgerFiguresService from "@/services/ledger-figures";

import { useLedgerMonthFigures } from "./use-ledger-month-figures";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function makeLedgerMonthFigures(
  overrides: Partial<LedgerMonthFigures> = {},
): LedgerMonthFigures {
  return {
    cashBalance: 1000,
    cashCap: 1000,
    investmentBalance: 400,
    ledgerId: "ledger-1",
    ledgerName: "Primary",
    monthlyInvestmentTarget: 120,
    ...overrides,
  };
}

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

describe("useLedgerMonthFigures", () => {
  it("does not fetch when uid is empty", () => {
    const spy = vi.spyOn(ledgerFiguresService, "getLedgerMonthFigures");
    renderHook(() => useLedgerMonthFigures("", "2026-12"), {
      wrapper: makeWrapper(),
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it("requests the given month", async () => {
    const spy = vi
      .spyOn(ledgerFiguresService, "getLedgerMonthFigures")
      .mockResolvedValue([]);
    renderHook(() => useLedgerMonthFigures("uid-1", "2026-12"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("2026-12");
    });
  });

  it("returns the fetched figures", async () => {
    const figures = [makeLedgerMonthFigures()];
    vi.spyOn(ledgerFiguresService, "getLedgerMonthFigures").mockResolvedValue(
      figures,
    );
    const { result } = renderHook(
      () => useLedgerMonthFigures("uid-1", "2026-12"),
      { wrapper: makeWrapper() },
    );
    await waitFor(() => {
      expect(result.current.ledgerFigures).toEqual(figures);
    });
  });

  it("surfaces a failed request as an error", async () => {
    vi.spyOn(ledgerFiguresService, "getLedgerMonthFigures").mockRejectedValue(
      new Error("Ledger figures request failed: 500"),
    );
    const { result } = renderHook(
      () => useLedgerMonthFigures("uid-1", "2026-12"),
      { wrapper: makeWrapper() },
    );
    await waitFor(() => {
      expect(result.current.error?.message).toBe(
        "Ledger figures request failed: 500",
      );
    });
  });
});
