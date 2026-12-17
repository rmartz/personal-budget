import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useCloseEndedMonths,
  useCloseEndedMonthsOnLoad,
} from "@/hooks/use-close-ended-months";
import {
  makeClosedMonth,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";
import { getReconciliation } from "@/services/reconciliations";

vi.mock("@/services/reconciliations", () => ({
  getReconciliation: vi.fn(),
}));

function makeWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
  };
}

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2026-12-16T09:00:00.000Z"));
  vi.mocked(getReconciliation).mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useCloseEndedMonthsOnLoad", () => {
  it("reads the current month through the server", async () => {
    renderHook(
      () => {
        useCloseEndedMonthsOnLoad("uid-1");
      },
      {
        wrapper: makeWrapper(newClient()),
      },
    );
    await waitFor(() => {
      expect(getReconciliation).toHaveBeenCalledExactlyOnceWith("2026-12");
    });
  });

  it("reads nothing while signed out", async () => {
    renderHook(
      () => {
        useCloseEndedMonthsOnLoad("");
      },
      {
        wrapper: makeWrapper(newClient()),
      },
    );
    await vi.advanceTimersByTimeAsync(10);
    expect(getReconciliation).not.toHaveBeenCalled();
  });

  it("reads again once another month has ended", async () => {
    const client = newClient();
    renderHook(
      () => {
        useCloseEndedMonthsOnLoad("uid-1");
      },
      {
        wrapper: makeWrapper(client),
      },
    );
    await waitFor(() => {
      expect(getReconciliation).toHaveBeenCalledOnce();
    });
    vi.setSystemTime(new Date("2027-01-01T11:30:00.000Z"));
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    await waitFor(() => {
      expect(getReconciliation).toHaveBeenCalledTimes(2);
    });
  });

  it("doesn't read again before the month has ended everywhere", async () => {
    const client = newClient();
    renderHook(
      () => {
        useCloseEndedMonthsOnLoad("uid-1");
      },
      {
        wrapper: makeWrapper(client),
      },
    );
    await waitFor(() => {
      expect(getReconciliation).toHaveBeenCalledOnce();
    });
    vi.setSystemTime(new Date("2027-01-01T10:30:00.000Z"));
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(getReconciliation).toHaveBeenCalledOnce();
  });
});

describe("useCloseEndedMonths", () => {
  it("reads nothing without a pending month", async () => {
    renderHook(() => useCloseEndedMonths("uid-1", undefined), {
      wrapper: makeWrapper(newClient()),
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(getReconciliation).not.toHaveBeenCalled();
  });

  it("reads the pending month through the server", async () => {
    renderHook(() => useCloseEndedMonths("uid-1", "2026-11"), {
      wrapper: makeWrapper(newClient()),
    });
    await waitFor(() => {
      expect(getReconciliation).toHaveBeenCalledExactlyOnceWith("2026-11");
    });
  });

  it("is still open when the server reads it back without a snapshot", async () => {
    vi.mocked(getReconciliation).mockResolvedValue(makeReconciliation());
    const { result } = renderHook(
      () => useCloseEndedMonths("uid-1", "2026-11"),
      { wrapper: makeWrapper(newClient()) },
    );
    await waitFor(() => {
      expect(result.current.stillOpen).toBe(true);
    });
  });

  it("isn't still open once the server returns the snapshot", async () => {
    vi.mocked(getReconciliation).mockResolvedValue(
      makeReconciliation({ closed: makeClosedMonth() }),
    );
    const { result } = renderHook(
      () => useCloseEndedMonths("uid-1", "2026-11"),
      { wrapper: makeWrapper(newClient()) },
    );
    await waitFor(() => {
      expect(getReconciliation).toHaveBeenCalledOnce();
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(result.current.stillOpen).toBe(false);
  });
});
