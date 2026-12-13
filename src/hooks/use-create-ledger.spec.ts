import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Ledger } from "@/lib/types";
import * as ledgersService from "@/services/ledgers";

import { useCreateLedger } from "./use-create-ledger";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function makeWrapper(queryClient = makeQueryClient()) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

function makeLedger(overrides: Partial<Ledger> = {}): Ledger {
  return {
    id: "new-id",
    name: "Test Ledger",
    cashCap: undefined,
    cashBalance: 0,
    investmentBalance: 0,
    ...overrides,
  };
}

describe("useCreateLedger", () => {
  it("calls createLedger with the input data", async () => {
    const ledger = makeLedger({ id: "abc", name: "Groceries" });
    const spy = vi
      .spyOn(ledgersService, "createLedger")
      .mockResolvedValue(ledger);

    const { result } = renderHook(() => useCreateLedger("uid-123"), {
      wrapper: makeWrapper(),
    });

    result.current.mutate({ name: "Groceries", cashCap: 300 });

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith({
        name: "Groceries",
        cashCap: 300,
      });
    });
  });

  it("adds the new ledger to the cached list", async () => {
    const existing = makeLedger({ id: "old" });
    const created = makeLedger({ id: "new" });
    vi.spyOn(ledgersService, "createLedger").mockResolvedValue(created);
    const queryClient = makeQueryClient();
    queryClient.setQueryData(["ledgers", "uid-123"], [existing]);

    const { result } = renderHook(() => useCreateLedger("uid-123"), {
      wrapper: makeWrapper(queryClient),
    });
    await result.current.mutateAsync({ name: "Groceries" });

    expect(queryClient.getQueryData(["ledgers", "uid-123"])).toEqual([
      existing,
      created,
    ]);
  });

  it("leaves a list that was never loaded unloaded", async () => {
    vi.spyOn(ledgersService, "createLedger").mockResolvedValue(makeLedger());
    const queryClient = makeQueryClient();

    const { result } = renderHook(() => useCreateLedger("uid-123"), {
      wrapper: makeWrapper(queryClient),
    });
    await result.current.mutateAsync({ name: "Groceries" });

    expect(queryClient.getQueryData(["ledgers", "uid-123"])).toBeUndefined();
  });

  it("rejects with an error when uid is empty", async () => {
    const spy = vi.spyOn(ledgersService, "createLedger");

    const { result } = renderHook(() => useCreateLedger(""), {
      wrapper: makeWrapper(),
    });

    result.current.mutate({ name: "Groceries" });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(spy).not.toHaveBeenCalled();
    expect(result.current.error!.message).toBe(
      "Cannot create ledger: user is not authenticated",
    );
  });
});
