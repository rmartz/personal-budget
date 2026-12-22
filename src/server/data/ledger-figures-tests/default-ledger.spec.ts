import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { deriveLiveMonth } from "@/server/data/live-month";

/** A fake database of whole values by path, which a transaction can fill. */
function fakeDatabase(stored: Record<string, unknown>) {
  const makeRef = (path: string) => ({
    child: (segment: string) => makeRef(`${path}/${segment}`),
    get: () =>
      Promise.resolve({
        exists: () => stored[path] !== undefined,
        val: () => stored[path] ?? null,
      }),
    push: () => ({ key: "default-ledger" }),
    transaction: (update: (current: unknown) => unknown) => {
      stored[path] = update(stored[path] ?? null) ?? stored[path];
      return Promise.resolve();
    },
  });
  vi.mocked(getAdminDatabase).mockReturnValue({
    ref: (path: string) => makeRef(path),
  } as never);
}

describe("a month with only the unused default ledger", () => {
  it("calls for no trade under any posture", async () => {
    // $5,000 of holdings and an overdrawn account, so any posture that counted
    // the empty ledger would sell.
    const stored: Record<string, unknown> = {
      "users/uid-1/investmentAccounts": {
        stocks: { name: "US Stocks", targetPercent: 100 },
      },
      "users/uid-1/reconciliationAccounts": {
        checking: {
          name: "Checking",
          tier: ReconciliationAccountTier.ShortTerm,
        },
      },
      "users/uid-1/reconciliations/2026-12": {
        accountBalances: { checking: -1500 },
        holdingBalances: { stocks: 5000 },
        updatedAt: "2026-12-05T12:00:00.000Z",
      },
    };
    fakeDatabase(stored);
    const { tradeByPosture } = await deriveLiveMonth(
      "uid-1",
      "2026-12",
      monthBounds("2026-12")!,
      "2026-12-22",
    );
    expect(tradeByPosture).toEqual({
      [Posture.Aggressive]: 0,
      [Posture.Balanced]: 0,
      [Posture.Conservative]: 0,
    });
  });
});
