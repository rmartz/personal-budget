import { afterEach, describe, expect, it, vi } from "vitest";

let nextKey = 0;

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  push: vi.fn(() => ({ key: `trade-${String(++nextKey)}` })),
  ref: vi.fn((_db: unknown, path: string) => ({ path })),
  remove: vi.fn(() => Promise.resolve()),
  update: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/lib/firebase/client", () => ({ getClientApp: vi.fn() }));

import { update } from "firebase/database";

import { createInvestmentTrades } from "@/services/investment-trades";

describe("createInvestmentTrades", () => {
  afterEach(() => {
    vi.clearAllMocks();
    nextKey = 0;
  });

  it("writes every trade in one update", async () => {
    await createInvestmentTrades("uid-1", [
      { amount: 480, date: "2026-12-22", holdingId: "bonds", kind: "sell" },
      {
        amount: 120,
        date: "2026-12-22",
        holdingId: "stocks",
        kind: "sell",
        settlementAccountId: "checking",
      },
    ]);
    expect(vi.mocked(update)).toHaveBeenCalledOnce();
    const written = vi.mocked(update).mock.calls[0]?.[1];
    expect(Object.keys(written ?? {})).toEqual(["trade-1", "trade-2"]);
  });

  it("refuses the whole set when an amount isn't above zero", async () => {
    await expect(
      createInvestmentTrades("uid-1", [
        { amount: 480, date: "2026-12-22", holdingId: "bonds", kind: "buy" },
        { amount: 0, date: "2026-12-22", holdingId: "stocks", kind: "buy" },
      ]),
    ).rejects.toThrow();
    expect(vi.mocked(update)).not.toHaveBeenCalled();
  });
});
