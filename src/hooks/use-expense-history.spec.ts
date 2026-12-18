import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useExpenseHistory } from "@/hooks/use-expense-history";
import * as service from "@/services/expense-history";

const HISTORY = {
  average: 131,
  months: [{ amount: 131, estimated: false, month: "2025-12" }],
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 0, 15));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderHistory(expenseId: string | undefined) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useExpenseHistory("uid-1", expenseId), {
    wrapper: ({ children }: { children: React.ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  });
}

describe("useExpenseHistory", () => {
  it("loads nothing without an expense", () => {
    const spy = vi.spyOn(service, "getExpenseHistory");
    renderHistory(undefined);
    expect(spy).not.toHaveBeenCalled();
  });

  it("ends the history with last month", () => {
    const spy = vi
      .spyOn(service, "getExpenseHistory")
      .mockResolvedValue(HISTORY);
    renderHistory("electric");
    expect(spy).toHaveBeenCalledWith("electric", "2025-12");
  });

  it("returns the loaded history", async () => {
    vi.spyOn(service, "getExpenseHistory").mockResolvedValue(HISTORY);
    const { result } = renderHistory("electric");
    await waitFor(() => {
      expect(result.current.history).toEqual(HISTORY);
    });
  });

  it("reports a failed load", async () => {
    vi.spyOn(service, "getExpenseHistory").mockRejectedValue(new Error("500"));
    const { result } = renderHistory("electric");
    await waitFor(() => {
      expect(result.current.hasError).toBe(true);
    });
  });
});
