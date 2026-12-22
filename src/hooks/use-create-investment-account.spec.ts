import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useCreateInvestmentAccount } from "@/hooks/use-create-investment-account";
import {
  makeInvestmentAccount,
  makeInvestmentsSummaryData,
} from "@/lib/reconciliation/fixtures";
import { HoldingValueSaveError } from "@/lib/reconciliation/holding-value-save-error";
import type { InvestmentsSummaryData } from "@/lib/reconciliation/investments-summary";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

const mockCreateInvestmentAccount = vi.fn();
const mockPatchReconciliation = vi.fn();

vi.mock("@/services/investment-accounts", () => ({
  createInvestmentAccount: (...args: unknown[]): Promise<unknown> =>
    mockCreateInvestmentAccount(...args) as Promise<unknown>,
}));

vi.mock("@/services/reconciliations", () => ({
  patchReconciliation: (...args: unknown[]): Promise<unknown> =>
    mockPatchReconciliation(...args) as Promise<unknown>,
}));

function makeWrapper(queryClient = new QueryClient()) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useCreateInvestmentAccount", () => {
  it("creates the holding with the entered values", async () => {
    mockCreateInvestmentAccount.mockResolvedValue({
      id: "acct-new",
      name: "Roth IRA",
      targetPercent: 25,
    });
    const { result } = renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.createOne({
        name: "Roth IRA",
        targetPercent: 25,
      });
    });

    expect(mockCreateInvestmentAccount).toHaveBeenCalledWith("uid-1", {
      createdMonth: currentReconciliationMonth(),
      name: "Roth IRA",
      targetPercent: 25,
    });
  });

  it("sets isSubmitting true during submission and false after", async () => {
    let resolve!: () => void;
    mockCreateInvestmentAccount.mockReturnValue(
      new Promise<void>((r) => {
        resolve = r;
      }),
    );

    const { result } = renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(),
    });

    let createPromise!: Promise<unknown>;
    act(() => {
      createPromise = result.current.createOne({
        name: "Roth IRA",
        targetPercent: 25,
      });
    });

    expect(result.current.isSubmitting).toBe(true);

    await act(async () => {
      resolve();
      await createPromise;
    });

    expect(result.current.isSubmitting).toBe(false);
  });

  it("throws when uid is empty", async () => {
    const { result } = renderHook(() => useCreateInvestmentAccount(""), {
      wrapper: makeWrapper(),
    });

    await expect(
      act(async () => {
        await result.current.createOne({
          name: "Roth IRA",
          targetPercent: 25,
        });
      }),
    ).rejects.toThrow(
      "Cannot create investment account: user is not authenticated",
    );

    expect(mockCreateInvestmentAccount).not.toHaveBeenCalled();
  });
});

describe("useCreateInvestmentAccount — investments summary", () => {
  const bonds = makeInvestmentAccount({
    id: "acct-1",
    name: "Bonds",
    targetPercent: 40,
  });

  it("refetches the computed figures", async () => {
    mockCreateInvestmentAccount.mockResolvedValue(bonds);
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      ["investments-summary", "uid-1", "2026-03"],
      makeInvestmentsSummaryData({ accounts: [] }),
    );
    const { result } = renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.createOne({ name: "Roth IRA", targetPercent: 25 });
    });

    expect(
      queryClient.getQueryState(["investments-summary", "uid-1", "2026-03"])
        ?.isInvalidated,
    ).toBe(true);
  });

  it("shows the new holding", async () => {
    mockCreateInvestmentAccount.mockResolvedValue(bonds);
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      ["investments-summary", "uid-1", "2026-03"],
      makeInvestmentsSummaryData({ accounts: [] }),
    );
    const { result } = renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.createOne({ name: "Roth IRA", targetPercent: 25 });
    });

    expect(
      queryClient.getQueryData<InvestmentsSummaryData>([
        "investments-summary",
        "uid-1",
        "2026-03",
      ])?.accounts,
    ).toEqual([bonds]);
  });

  it("shows the new holding once when a refetch already found it", async () => {
    mockCreateInvestmentAccount.mockResolvedValue(bonds);
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      ["investments-summary", "uid-1", "2026-03"],
      makeInvestmentsSummaryData({ accounts: [bonds] }),
    );
    const { result } = renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.createOne({ name: "Roth IRA", targetPercent: 25 });
    });

    expect(
      queryClient.getQueryData<InvestmentsSummaryData>([
        "investments-summary",
        "uid-1",
        "2026-03",
      ])?.accounts,
    ).toEqual([bonds]);
  });
});

describe("useCreateInvestmentAccount — current value", () => {
  const holding = makeInvestmentAccount({ createdMonth: "2026-12", id: "new" });
  const input = { name: "Roth IRA", targetPercent: 25 };

  function renderCreate() {
    mockCreateInvestmentAccount.mockResolvedValue(holding);
    mockPatchReconciliation.mockResolvedValue(new Date());
    return renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(),
    }).result;
  }

  async function createIgnoringFailure(
    result: ReturnType<typeof renderCreate>,
  ) {
    await act(async () => {
      await result.current.createOne(input, 6400).catch(() => undefined);
    });
  }

  it("enters the value as the holding's balance for its month", async () => {
    const result = renderCreate();
    await act(async () => {
      await result.current.createOne(input, 6400);
    });
    expect(mockPatchReconciliation).toHaveBeenCalledExactlyOnceWith("2026-12", {
      holdingBalances: { new: 6400 },
    });
  });

  it("keeps the page's figures while they reload after the value", async () => {
    mockCreateInvestmentAccount.mockResolvedValue(holding);
    mockPatchReconciliation.mockResolvedValue(new Date());
    const queryClient = new QueryClient();
    const key = ["investments-summary", "uid-1", "2026-12"];
    queryClient.setQueryData(key, makeInvestmentsSummaryData({ accounts: [] }));
    const { result } = renderHook(() => useCreateInvestmentAccount("uid-1"), {
      wrapper: makeWrapper(queryClient),
    });
    await act(async () => {
      await result.current.createOne(input, 6400);
    });
    expect(
      queryClient.getQueryData<InvestmentsSummaryData>(key)?.accounts,
    ).toEqual([holding]);
  });

  it("writes no balance when the value is left blank", async () => {
    const result = renderCreate();
    await act(async () => {
      await result.current.createOne(input);
    });
    expect(mockPatchReconciliation).not.toHaveBeenCalled();
  });

  it("says the holding was added when only its value failed", async () => {
    const result = renderCreate();
    mockPatchReconciliation.mockRejectedValue(new Error("offline"));
    await expect(
      act(async () => {
        await result.current.createOne(input, 6400);
      }),
    ).rejects.toBeInstanceOf(HoldingValueSaveError);
  });

  it("holds the added holding while its value is pending", async () => {
    const result = renderCreate();
    mockPatchReconciliation.mockRejectedValueOnce(new Error("offline"));
    await createIgnoringFailure(result);
    expect(result.current.valuePending).toBe(true);
  });

  it("doesn't add the holding again when its value is retried", async () => {
    const result = renderCreate();
    mockPatchReconciliation.mockRejectedValueOnce(new Error("offline"));
    await createIgnoringFailure(result);
    await act(async () => {
      await result.current.createOne(input, 6400);
    });
    expect(mockCreateInvestmentAccount).toHaveBeenCalledOnce();
  });

  it("lets the holding go once its month has closed", async () => {
    const result = renderCreate();
    mockPatchReconciliation.mockRejectedValueOnce(
      new MonthClosedError("2026-12"),
    );
    await createIgnoringFailure(result);
    expect(result.current.valuePending).toBe(false);
  });

  it("adds a new holding after the dialog closes", async () => {
    const result = renderCreate();
    mockPatchReconciliation.mockRejectedValueOnce(new Error("offline"));
    await createIgnoringFailure(result);
    act(() => {
      result.current.close();
    });
    await act(async () => {
      await result.current.createOne(input);
    });
    expect(mockCreateInvestmentAccount).toHaveBeenCalledTimes(2);
  });
});
