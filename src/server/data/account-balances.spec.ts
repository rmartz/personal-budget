import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/data/reconciliations", () => ({
  listReconciliations: vi.fn(),
}));

import { makeReconciliation } from "@/lib/reconciliation/fixtures";
import { readLatestAccountBalances } from "@/server/data/account-balances";
import { listReconciliations } from "@/server/data/reconciliations";

afterEach(() => {
  vi.clearAllMocks();
});

describe("readLatestAccountBalances", () => {
  it("reads every month the caller has", async () => {
    vi.mocked(listReconciliations).mockResolvedValue([]);
    await readLatestAccountBalances("uid-1");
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
    expect(await readLatestAccountBalances("uid-1")).toEqual({
      a1: { amount: 5, month: "2026-11" },
    });
  });
});
