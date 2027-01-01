import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useReconciliationInputs } from "@/hooks/use-reconciliation-inputs";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import { patchReconciliation } from "@/services/reconciliations";

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: vi.fn(),
}));
vi.mock("@/services/reconciliations", () => ({ patchReconciliation: vi.fn() }));

const MONTH = "2026-12";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ["Date"] });
  // Sent, and never answered: each edit stays a draft.
  vi.mocked(patchReconciliation).mockReturnValue(new Promise(() => undefined));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

function renderInputs(stored: Partial<Reconciliation> = {}) {
  vi.mocked(useStoredReconciliation).mockReturnValue({
    data: makeReconciliation({
      accountBalances: { checking: 5000 },
      accountBalancesEnteredOn: { checking: "2026-12-01" },
      month: MONTH,
      ...stored,
    }),
  } as ReturnType<typeof useStoredReconciliation>);
  const client = new QueryClient();
  return renderHook(() => useReconciliationInputs("uid-1", MONTH), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  }).result;
}

const sentPatch = () => vi.mocked(patchReconciliation).mock.lastCall?.[1];

describe("useReconciliationInputs — setBillPaid (#1352)", () => {
  it.each([
    [
      "marks one held by its date as paid today",
      false,
      true,
      { accountId: "checking", paidOn: "2026-12-10" },
    ],
    [
      "ties one marked not paid to the balance it is still in",
      true,
      false,
      { accountId: "checking", enteredOn: "2026-12-01" },
    ],
    ["takes the mark away when set back to held", false, false, null],
  ])("%s", (_name, isPaidByEntryDay, isPaid, sent) => {
    const result = renderInputs();
    act(() => {
      result.current.setBillPaid(
        { accountId: "checking", id: "rent", isPaidByEntryDay },
        isPaid,
      );
    });
    expect(sentPatch()).toEqual({ paidBillPayments: { rent: sent } });
  });

  it("keeps the account a payment was marked not paid against (#1384)", () => {
    const result = renderInputs({
      paidBillPayments: {
        rent: { accountId: "checking", enteredOn: "2026-12-01" },
      },
    });
    act(() => {
      result.current.setBillPaid(
        {
          accountId: "thrift",
          id: "rent",
          isPaidByEntryDay: true,
          stillInAccountId: "checking",
        },
        true,
      );
    });
    expect(sentPatch()).toEqual({
      paidBillPayments: {
        rent: { accountId: "checking", paidOn: "2026-12-10" },
      },
    });
  });
});

describe("useReconciliationInputs — the entry day (#1352)", () => {
  it("goes by the stored day", () => {
    expect(renderInputs().current.enteredAt.cashDays).toEqual({
      checking: "2026-12-01",
    });
  });

  it("counts a balance entered again unchanged as entered today", () => {
    const result = renderInputs();
    act(() => {
      result.current.reenterAccountBalance("checking");
    });
    expect(sentPatch()).toEqual({ accountBalances: { checking: 5000 } });
    expect(result.current.enteredAt.cashDays).toEqual({
      checking: "2026-12-10",
    });
  });

  it("keeps the day an unsaved balance was typed past midnight", () => {
    const result = renderInputs();
    act(() => {
      result.current.setAmount("accountBalances", "checking", 3200);
    });
    vi.setSystemTime(new Date(2026, 11, 11, 9));
    act(() => {
      result.current.setAmount("accountBalances", "savings", 100);
    });
    expect(result.current.enteredAt.cashDays).toEqual({
      checking: "2026-12-10",
      savings: "2026-12-11",
    });
  });

  it("has no balance or entry day once cleared, and today's when entered again", () => {
    const result = renderInputs();
    act(() => {
      result.current.setAmount("accountBalances", "checking", undefined);
    });
    expect(result.current.shown.accountBalances["checking"]).toBeUndefined();
    expect(result.current.enteredAt.cashDays).toEqual({});
    act(() => {
      result.current.setAmount("accountBalances", "checking", 3200);
    });
    expect(result.current.enteredAt.cashDays).toEqual({
      checking: "2026-12-10",
    });
  });
});
