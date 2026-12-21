import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/reconciliation-accounts", () => ({
  createReconciliationAccount: vi.fn(),
}));

import { useCreateAccount } from "@/hooks/use-create-account";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { RequestRefusedError } from "@/lib/http/request-refused-error";
import { createReconciliationAccount } from "@/services/reconciliation-accounts";

const input = {
  name: "Everyday",
  startingBalance: 100,
  targetFloat: undefined,
  type: ReconciliationAccountTier.ShortTerm,
};

function renderCreate() {
  const queryClient = new QueryClient();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const { result } = renderHook(() => useCreateAccount("uid-1"), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children),
  });
  return { invalidate, result };
}

/** The request body of each attempt. */
function sentBodies(): unknown[] {
  return vi
    .mocked(createReconciliationAccount)
    .mock.calls.map(([body]) => body);
}

async function attempt(
  result: { current: ReturnType<typeof useCreateAccount> },
  data = input,
) {
  await act(async () => {
    await result.current.create(data).catch(() => undefined);
  });
}

beforeEach(() => {
  // 23:00 on 30 November in the test's local zone.
  vi.useFakeTimers({ now: new Date(2026, 10, 30, 23), toFake: ["Date"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("useCreateAccount", () => {
  it("stamps the starting balance with the current month", async () => {
    const { result } = renderCreate();
    await attempt(result);
    expect(sentBodies()[0]).toMatchObject({
      startingBalance: { amount: 100, month: "2026-11" },
    });
  });

  it("resends an attempt that may have been saved unchanged, after the month turns", async () => {
    vi.mocked(createReconciliationAccount).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    const { result } = renderCreate();
    await attempt(result);
    vi.setSystemTime(new Date(2026, 11, 1, 1));
    await attempt(result);
    const [first, second] = sentBodies();
    expect(second).toEqual(first);
  });

  it("sends the new details after a refused attempt", async () => {
    vi.mocked(createReconciliationAccount).mockRejectedValueOnce(
      new RequestRefusedError(400, "refused"),
    );
    const { result } = renderCreate();
    await attempt(result);
    await attempt(result, { ...input, name: "Spending" });
    expect(sentBodies()[1]).toMatchObject({ name: "Spending" });
  });

  it("keeps the key after a refused attempt", async () => {
    vi.mocked(createReconciliationAccount).mockRejectedValueOnce(
      new RequestRefusedError(400, "refused"),
    );
    const { result } = renderCreate();
    await attempt(result);
    await attempt(result);
    const [first, second] = sentBodies() as { id: string }[];
    expect(second?.id).toBe(first?.id);
  });

  it("gives the next account a new key once closed", async () => {
    const { result } = renderCreate();
    await attempt(result);
    act(() => {
      result.current.close();
    });
    await attempt(result);
    const [first, second] = sentBodies() as { id: string }[];
    expect(second?.id).not.toBe(first?.id);
  });

  it("refreshes the accounts when closed after an attempt that may have been saved", async () => {
    vi.mocked(createReconciliationAccount).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    const { invalidate, result } = renderCreate();
    await attempt(result);
    act(() => {
      result.current.close();
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["reconciliationAccounts", "uid-1"],
    });
  });

  it("doesn't refresh when closed without an attempt", () => {
    const { invalidate, result } = renderCreate();
    act(() => {
      result.current.close();
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});
