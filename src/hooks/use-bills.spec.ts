import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  invalidateBills,
  useBillActions,
  useBillHistory,
  useBills,
} from "@/hooks/use-bills";
import type { BillEntry } from "@/lib/bills/bill-entry";
import {
  makeBillEntry,
  makeBillHistory,
} from "@/lib/bills/bill-tests/entry-fixtures";
import { getBillHistory, getBills } from "@/services/bill-lists";
import { createBill, updateBill } from "@/services/bills";
import { deleteLedgerRecord } from "@/services/goal-lifecycle";

vi.mock("@/services/bill-lists", () => ({
  getBillHistory: vi.fn(),
  getBills: vi.fn(),
}));
vi.mock("@/services/bills", () => ({
  createBill: vi.fn(),
  updateBill: vi.fn(),
}));
vi.mock("@/services/goal-lifecycle", () => ({ deleteLedgerRecord: vi.fn() }));

const insurance = makeBillEntry();

beforeEach(() => {
  vi.mocked(getBills).mockResolvedValue([insurance]);
  vi.mocked(getBillHistory).mockResolvedValue(makeBillHistory());
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  onlineManager.setOnline(true);
});

function render<T>(hook: () => T) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return { client, ...renderHook(hook, { wrapper }) };
}

describe("useBills", () => {
  it("gives the Bills and what each is paid from", async () => {
    const { result } = render(() => useBills("uid-1"));
    await waitFor(() => {
      expect(result.current.bills).toEqual([insurance]);
    });
    expect(result.current.loadedPaidFrom).toEqual([
      { id: "insurance", name: "Car Insurance" },
    ]);
  });

  it("doesn't look like no Bills while a first load waits for the network", () => {
    onlineManager.setOnline(false);
    const { result } = render(() => useBills("uid-1"));
    expect(result.current).toMatchObject({
      isLoading: true,
      loadedPaidFrom: undefined,
    });
  });

  it("reports an error when the first load fails", async () => {
    const error = new Error("offline");
    vi.mocked(getBills).mockRejectedValue(error);
    const { result } = render(() => useBills("uid-1"));
    await waitFor(() => {
      expect(result.current.error).toBe(error);
    });
  });

  it("keeps the last Bills when a refetch fails", async () => {
    const { client, result } = render(() => useBills("uid-1"));
    await waitFor(() => {
      expect(result.current.bills).toHaveLength(1);
    });
    vi.mocked(getBills).mockRejectedValue(new Error("offline"));
    await act(() => client.refetchQueries());
    expect(result.current).toMatchObject({
      bills: [insurance],
      error: undefined,
    });
  });
});

describe("useBillHistory", () => {
  it("gives the Bill with its payments", async () => {
    const { result } = render(() => useBillHistory("uid-1", "insurance"));
    await waitFor(() => {
      expect(result.current.history?.payments).toHaveLength(2);
    });
  });

  it("has no Bill, and isn't loading, when there is none", async () => {
    vi.mocked(getBillHistory).mockResolvedValue(null);
    const { result } = render(() => useBillHistory("uid-1", "nope"));
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current).toMatchObject({
      error: undefined,
      history: undefined,
    });
  });
});

describe("useBillActions", () => {
  const input = {
    cadence: { anchorOn: "2027-03-03", every: 6, unit: "month" },
    isFixed: true,
    name: "Car Insurance",
    periodAmount: 620,
    setAside: 0,
  } as const;

  it.each([
    [
      "adding",
      (a: ReturnType<typeof useBillActions>) => a.addBill("home", input),
      createBill,
      ["uid-1", "home", input],
    ],
    [
      "editing",
      (a: ReturnType<typeof useBillActions>) =>
        a.editBill("home", "insurance", input),
      updateBill,
      ["uid-1", "home", "insurance", input],
    ],
    [
      "deleting",
      (a: ReturnType<typeof useBillActions>) =>
        a.deleteBill("home", "insurance"),
      deleteLedgerRecord,
      ["uid-1", "home", "insurance"],
    ],
  ])("refreshes the Bills after %s one", async (_name, run, service, args) => {
    const { result } = render(() => ({
      actions: useBillActions("uid-1"),
      list: useBills("uid-1"),
    }));
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false);
    });
    vi.mocked(getBills).mockResolvedValue([]);
    await act(() => run(result.current.actions));
    expect(service).toHaveBeenCalledExactlyOnceWith(...args);
    await waitFor(() => {
      expect(result.current.list.bills).toEqual([]);
    });
  });
});

describe("useBillActions' deleteBill", () => {
  it("drops a list no page shows, so it can't show the deleted Bill", async () => {
    const { client, result } = render(() => useBillActions("uid-1"));
    const listKey = ["bills", "uid-1", "list", "2027-01-02"];
    client.setQueryData(listKey, [insurance]);
    await act(() => result.current.deleteBill("home", "insurance"));
    expect(client.getQueryData(listKey)).toBeUndefined();
  });
});

describe("invalidateBills", () => {
  it("reads again when the first read is still under way", async () => {
    const early = Promise.withResolvers<BillEntry[]>();
    vi.mocked(getBills).mockReturnValueOnce(early.promise);
    const { client, result } = render(() => useBills("uid-1"));
    vi.mocked(getBills).mockResolvedValue([]);
    await act(() => invalidateBills(client, "uid-1"));
    await act(async () => {
      early.resolve([insurance]);
      await early.promise;
    });
    expect(result.current.bills).toEqual([]);
  });
});
