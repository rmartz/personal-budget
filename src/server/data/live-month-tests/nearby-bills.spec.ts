import { describe, expect, it, vi } from "vitest";

import { getAdminDatabase } from "@/lib/firebase/admin";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { deriveLiveMonth } from "@/server/data/live-month";

vi.mock("@/lib/firebase/admin", () => ({ getAdminDatabase: vi.fn() }));

/** A read-only stand-in for the Admin SDK over `root`. */
function refAt(root: unknown, path: string): unknown {
  let value: unknown = root;
  for (const key of path.split("/").filter(Boolean)) {
    value =
      value !== null && typeof value === "object"
        ? ((value as Record<string, unknown>)[key] ?? null)
        : null;
  }
  return {
    child: (child: string) => refAt(root, `${path}/${child}`),
    get: () =>
      Promise.resolve({ exists: () => value !== null, val: () => value }),
  };
}

/** Stores `user` with one ledger, so reading the ledgers creates none. */
function useUser(user: Record<string, unknown>) {
  const stored = { budgetLedgers: { everyday: { name: "Everyday" } }, ...user };
  vi.mocked(getAdminDatabase).mockReturnValue({
    ref: (path: string) => refAt({ users: { "uid-1": stored } }, path),
  } as never);
}

const NOVEMBER = "2026-11";

async function deriveNovember() {
  const bounds = monthBounds(NOVEMBER);
  if (!bounds) throw new Error("Not a month");
  return deriveLiveMonth("uid-1", NOVEMBER, bounds, "2026-12-22");
}

describe("deriveLiveMonth — a Bill due just after the month (#1360)", () => {
  /** Rent due December 1, and the Ledger's first deposit on `paidOn`. */
  const withDeposit = (paidOn: string) => ({
    budgetLedgerTransactions: {
      everyday: {
        pay: {
          amount: 1500,
          createdAt: "2026-10-01T12:00:00.000Z",
          date: paidOn,
          description: "Pay",
          order: "V",
          type: "deposit",
        },
        "rent_2026-12-01": {
          amount: 1800,
          billDueOn: "2026-12-01",
          createdAt: "2026-10-01T12:00:00.000Z",
          date: "2026-12-01",
          description: "Rent",
          goalId: "rent",
          order: "V",
          type: "expense",
        },
      },
    },
    reconciliationAccounts: {
      checking: { name: "Pursue Checking", tier: "short-term" },
    },
    reconciliations: {
      [NOVEMBER]: {
        accountBalances: { checking: 2500 },
        accountBalancesEnteredOn: { checking: "2026-11-01" },
      },
    },
  });

  it("holds it, apart from the month's own", async () => {
    useUser(withDeposit("2026-10-01"));
    const { bills, outcome } = await deriveNovember();
    expect(bills.payments).toEqual([]);
    expect(bills.nearby.map(({ id }) => id)).toEqual(["rent_2026-12-01"]);
    expect(outcome.result).toMatchObject({
      nearbyBills: {
        held: [{ amount: 1800, id: "rent_2026-12-01" }],
        notCovered: 0,
      },
      tierTargets: { shortTerm: 1800 },
    });
  });

  it("still says the Ledger's first deposit is scheduled when it pays for it", async () => {
    useUser(withDeposit("2026-11-20"));
    const { ledgerFigures, outcome, scheduledDeposits } =
      await deriveNovember();
    expect(ledgerFigures).toEqual([]);
    expect(outcome.result?.scheduledDeposits).toBeUndefined();
    expect(scheduledDeposits).toBe(1500);
  });
});

describe("deriveLiveMonth — a Bill due just before the month (#1360)", () => {
  /** Rent due October 30, in a November whose balance was entered on October 28. */
  const openedEarly = {
    budgetLedgerTransactions: {
      everyday: {
        pay: {
          amount: 3000,
          createdAt: "2026-10-01T12:00:00.000Z",
          date: "2026-10-01",
          description: "Pay",
          order: "V",
          type: "deposit",
        },
        "rent_2026-10-30": {
          amount: 1800,
          billDueOn: "2026-10-30",
          createdAt: "2026-10-01T12:00:00.000Z",
          date: "2026-10-30",
          description: "Rent",
          goalId: "rent",
          order: "V",
          type: "expense",
        },
      },
    },
    reconciliationAccounts: {
      checking: { name: "Pursue Checking", tier: "short-term" },
    },
    reconciliations: {
      [NOVEMBER]: {
        accountBalances: { checking: 3000 },
        accountBalancesEnteredOn: { checking: "2026-10-28" },
      },
    },
  };

  // A closed month keeps this list, and never works it out again.
  it("lists the one the result holds", async () => {
    useUser(openedEarly);
    const { bills, outcome } = await deriveNovember();
    expect(outcome.result?.nearbyBills?.held).toEqual([
      { amount: 1800, id: "rent_2026-10-30" },
    ]);
    expect(bills.nearby.map(({ id }) => id)).toEqual(["rent_2026-10-30"]);
  });
});
