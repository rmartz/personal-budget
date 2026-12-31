import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useReconciliationInputs } from "@/hooks/use-reconciliation-inputs";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

vi.mock("@/hooks/use-stored-reconciliation", () => ({
  useStoredReconciliation: vi.fn(),
}));

const MONTH = "2026-12";

// A server that stores a request's balance only when the test answers it, so
// the last one answered is the one that stays.
let stored: number | null | undefined;
let requestCount: number;
let requests: {
  answer: () => void;
  balance: number | null | undefined;
  fail: () => void;
}[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  stored = undefined;
  requestCount = 0;
  requests = [];
  vi.stubGlobal("fetch", (_url: string, init: { body: string }) => {
    const { accountBalances } = JSON.parse(init.body) as ReconciliationPatch;
    const balance = accountBalances?.["checking"];
    requestCount += 1;
    return new Promise<Response>((resolve, reject) => {
      requests.push({
        answer: () => {
          stored = balance;
          resolve(
            new Response(
              JSON.stringify({ updatedAt: "2026-12-10T09:00:00.000Z" }),
            ),
          );
        },
        balance,
        fail: () => {
          reject(new Error("offline"));
        },
      });
    });
  });
  vi.mocked(useStoredReconciliation).mockReturnValue({
    data: makeReconciliation({ month: MONTH }),
  } as ReturnType<typeof useStoredReconciliation>);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function openPage() {
  const client = new QueryClient();
  const { result, unmount } = renderHook(
    () => useReconciliationInputs("uid-1", MONTH),
    {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children),
    },
  );
  return {
    enter: (balance: number) => {
      act(() => {
        result.current.setAmount("accountBalances", "checking", balance);
        result.current.flush();
      });
    },
    leave: unmount,
  };
}

/** Answers every request out now, newest first, until none is left. */
async function answerNewestFirst() {
  for (let request = requests.pop(); request; request = requests.pop()) {
    request.answer();
    await act(() => vi.advanceTimersByTimeAsync(0));
  }
}

describe("useReconciliationInputs — coming back while a save is under way (#1337)", () => {
  it("stores the balance entered last, though the older save is slower", async () => {
    const first = openPage();
    first.enter(100);
    first.leave();
    openPage().enter(200);
    await answerNewestFirst();
    expect(stored).toBe(200);
  });

  it("sends a balance once when left mid-save and then stored", async () => {
    const page = openPage();
    page.enter(100);
    page.leave();
    await answerNewestFirst();
    expect(requestCount).toBe(1);
  });

  it("sends a balance again when left mid-save and its request fails", async () => {
    const page = openPage();
    page.enter(100);
    page.leave();
    requests.pop()?.fail();
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(requests.map(({ balance }) => balance)).toEqual([100]);
    await answerNewestFirst();
    expect(stored).toBe(100);
  });

  it("stores the later balance after an earlier one is sent again", async () => {
    const first = openPage();
    first.enter(100);
    first.leave();
    openPage().enter(200);
    requests.pop()?.fail();
    await act(() => vi.advanceTimersByTimeAsync(0));
    await answerNewestFirst();
    expect(stored).toBe(200);
  });

  it("sends the balances waiting as the page closes", async () => {
    const page = openPage();
    page.enter(100);
    page.leave();
    openPage().enter(200);
    expect(requestCount).toBe(1);
    window.dispatchEvent(new Event("pagehide"));
    await act(() => vi.advanceTimersByTimeAsync(0));
    window.dispatchEvent(new Event("pageshow"));
    expect(requests.map(({ balance }) => balance)).toContain(200);
    await answerNewestFirst();
  });

  it("stores the last balance typed before leaving mid-save", async () => {
    const page = openPage();
    page.enter(100);
    page.enter(150);
    page.leave();
    await answerNewestFirst();
    expect(stored).toBe(150);
  });
});
