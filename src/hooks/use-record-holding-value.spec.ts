import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRecordHoldingValue } from "@/hooks/use-record-holding-value";
import { recordHoldingValue } from "@/services/holding-values";

const monthBalances = vi.hoisted(() => ({
  canUpdate: true,
  month: "2026-12",
  reconciliation: null,
  save: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/hooks/use-month-balances", () => ({
  useMonthBalances: () => monthBalances,
}));

vi.mock("@/services/holding-values", () => ({
  deleteHoldingValue: vi.fn(() => Promise.resolve()),
  recordHoldingValue: vi.fn(() => Promise.resolve()),
}));

const today = vi.hoisted(() => ({ day: "2026-12-20" }));

vi.mock("@/lib/calendar-day", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  todayCalendarDay: () => today.day,
}));

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  monthBalances.month = "2026-12";
  today.day = "2026-12-20";
});

function wrapper({ children }: { children: ReactNode }) {
  return createElement(
    QueryClientProvider,
    { client: new QueryClient() },
    children,
  );
}

function render() {
  return renderHook(() => useRecordHoldingValue("uid-1"), { wrapper }).result
    .current;
}

describe("useRecordHoldingValue", () => {
  it("saves today's value as the month's balance", async () => {
    await render().recordValue("stocks", "2026-12-20", 7000);
    expect(monthBalances.save).toHaveBeenCalledWith("2026-12", {
      holdingBalances: { stocks: 7000 },
    });
  });

  it("records an earlier day's value as history only", async () => {
    await render().recordValue("stocks", "2026-12-05", 6800);
    expect(monthBalances.save).not.toHaveBeenCalled();
  });

  it("keeps today's value out of an earlier month still open", async () => {
    today.day = "2027-01-01";
    await render().recordValue("stocks", "2027-01-01", 7100);
    expect(vi.mocked(recordHoldingValue)).toHaveBeenCalledWith("uid-1", {
      date: "2027-01-01",
      holdingId: "stocks",
      value: 7100,
    });
  });
});
