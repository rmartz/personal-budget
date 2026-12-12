import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useCreateInvestmentAccount } from "./use-create-investment-account";

const mockCreateInvestmentAccount = vi.fn();

vi.mock("@/services/investment-accounts", () => ({
  createInvestmentAccount: (...args: unknown[]): Promise<unknown> =>
    mockCreateInvestmentAccount(...args) as Promise<unknown>,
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
  it("creates the holding with a zero current percent", async () => {
    mockCreateInvestmentAccount.mockResolvedValue({
      id: "acct-new",
      name: "Roth IRA",
      currentPercent: 10,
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
      name: "Roth IRA",
      currentPercent: 0,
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
  it("invalidates the user's summary after saving", async () => {
    mockCreateInvestmentAccount.mockResolvedValue(undefined);
    const queryClient = new QueryClient();
    queryClient.setQueryData(["investments-summary", "uid-1", "2026-03"], {});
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
});
