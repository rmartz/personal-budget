import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useLedgersInMonth } from "@/hooks/use-ledgers-in-month";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { getLedgerMonthFigures } from "@/services/ledger-figures";

vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const electric = makeBillPayment({ amount: 480, id: "electric" });
const water = makeBillPayment({ amount: 10, id: "water" });

type Amounts = Record<string, number | undefined>;

describe("useLedgersInMonth", () => {
  it("places a saved payment by its old amount until no edit is left", async () => {
    const client = new QueryClient();
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [electric, water],
      ledgers: [],
    });
    const { rerender, result } = renderHook(
      ({ amounts }: { amounts: Amounts }) =>
        useLedgersInMonth("uid-1", "2026-12", "2026-12-29", amounts),
      {
        initialProps: { amounts: {} },
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(QueryClientProvider, { client }, children),
      },
    );
    const saved = () => result.current.billPayments[0];
    await waitFor(() => {
      expect(saved()?.amount).toBe(480);
    });
    rerender({ amounts: { electric: 600 } });
    expect(saved()).toMatchObject({ amount: 600, amountBeforeEdits: 480 });

    // Electric is saved and read again while Water is typed.
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [{ ...electric, amount: 600 }, water],
      ledgers: [],
    });
    rerender({ amounts: { electric: 600, water: 1 } });
    await act(() => client.refetchQueries());
    rerender({ amounts: { water: 1 } });
    expect(saved()).toMatchObject({ amount: 600, amountBeforeEdits: 480 });

    rerender({ amounts: {} });
    expect(saved()?.amountBeforeEdits).toBeUndefined();
  });
});
