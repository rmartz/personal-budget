import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/data/reconciliations", () => ({
  listReconciliations: vi.fn(),
}));

import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import { readLatestBalances } from "@/server/data/account-balances";
import { listReconciliations } from "@/server/data/reconciliations";

afterEach(() => {
  vi.clearAllMocks();
});

describe("readLatestBalances", () => {
  it("reads every month the caller has", async () => {
    vi.mocked(listReconciliations).mockResolvedValue([]);
    await readLatestBalances("uid-1");
    expect(listReconciliations).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "0000-01",
      "9999-12",
    );
  });

  it("returns each account's latest balance", async () => {
    vi.mocked(listReconciliations).mockResolvedValue([
      makeReconciliation({ accountBalances: { a1: 5 }, month: "2026-11" }),
    ]);
    expect((await readLatestBalances("uid-1")).balances).toEqual({
      a1: { amount: 5, month: "2026-11" },
    });
  });

  it("returns each card's latest balances", async () => {
    vi.mocked(listReconciliations).mockResolvedValue([
      makeReconciliation({
        cardBalances: { c1: { statementBalance: 7, totalBalance: 9 } },
        month: "2026-11",
      }),
    ]);
    expect((await readLatestBalances("uid-1")).cardBalances).toEqual({
      c1: {
        statementBalance: { amount: 7, month: "2026-11" },
        totalBalance: { amount: 9, month: "2026-11" },
      },
    });
  });
});
