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

describe("deriveLiveMonth", () => {
  it("works a month out without an account added after it", async () => {
    useUser({
      reconciliationAccounts: {
        checking: { name: "Pursue Checking", tier: "short-term" },
        later: {
          createdMonth: "2026-12",
          name: "Thrifty Savings",
          tier: "reserve",
        },
      },
      reconciliations: {
        [NOVEMBER]: { accountBalances: { checking: 2500 } },
      },
    });

    const { outcome } = await deriveNovember();

    expect(outcome.result).toBeDefined();
  });

  it("leaves out an account added after it from the month's setup", async () => {
    useUser({
      reconciliationAccounts: {
        checking: { name: "Pursue Checking", tier: "short-term" },
        later: {
          createdMonth: "2026-12",
          name: "Thrifty Savings",
          tier: "reserve",
        },
      },
      reconciliations: {
        [NOVEMBER]: { accountBalances: { checking: 2500 } },
      },
    });

    const { setup } = await deriveNovember();

    expect(setup.accounts.map((a) => a.id)).toEqual(["checking"]);
  });

  it("works a month out without a first holding added after it", async () => {
    useUser({
      investmentAccounts: {
        stocks: {
          createdMonth: "2026-12",
          name: "Rearguard Brokerage",
          targetPercent: 100,
        },
      },
      reconciliationAccounts: {
        checking: { name: "Pursue Checking", tier: "short-term" },
      },
      reconciliations: {
        [NOVEMBER]: { accountBalances: { checking: 2500 } },
      },
    });

    const { outcome } = await deriveNovember();

    expect(outcome.result).toBeDefined();
  });
});

describe("deriveLiveMonth — the chosen Primary account (#1212)", () => {
  const twoCheckings = {
    pursue: { name: "Pursue Checking", tier: "short-term" },
    thrift: { name: "Thrift Checking", tier: "short-term" },
  };
  const balances = {
    [NOVEMBER]: { accountBalances: { pursue: 50, thrift: 2500 } },
  };

  it("works the month out through the chosen Primary", async () => {
    useUser({
      reconciliationAccounts: twoCheckings,
      reconciliations: balances,
      settings: { primaryAccountId: "thrift" },
    });

    const { outcome } = await deriveNovember();

    expect(outcome.result?.primaryAccountId).toBe("thrift");
  });

  it("infers it from the balances when none is chosen", async () => {
    useUser({
      reconciliationAccounts: twoCheckings,
      reconciliations: balances,
    });

    const { outcome } = await deriveNovember();

    expect(outcome.result?.primaryAccountId).toBe("pursue");
  });
});

describe("deriveLiveMonth — paid Bills (#1352)", () => {
  it.each([
    [
      "the month has marked paid",
      { paidBillPayments: { "rent_2026-11-05": true } },
      0,
    ],
    [
      "marked paid since its balance was entered (#1384)",
      {
        accountBalancesEnteredOn: { checking: "2026-11-01" },
        paidBillPayments: {
          "rent_2026-11-05": { accountId: "checking", paidOn: "2026-11-06" },
        },
      },
      1800,
    ],
    [
      "dated before its balance's entry day",
      { accountBalancesEnteredOn: { checking: "2026-11-06" } },
      0,
    ],
    [
      "marked not paid against an earlier balance",
      {
        accountBalancesEnteredOn: { checking: "2026-11-09" },
        paidBillPayments: {
          "rent_2026-11-05": { accountId: "checking", enteredOn: "2026-11-06" },
        },
      },
      0,
    ],
  ])(
    "holds the cash of a Bill payment only until its balance is without it: %s",
    async (_name, inputs, held) => {
      useUser({
        budgetLedgerTransactions: {
          everyday: {
            "rent_2026-11-05": {
              amount: 1800,
              billDueOn: "2026-11-05",
              createdAt: "2026-11-01T12:00:00.000Z",
              date: "2026-11-05",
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
            ...inputs,
          },
        },
      });

      const { bills, outcome } = await deriveNovember();

      expect(bills.payments.map(({ id, isPaid }) => [id, isPaid])).toEqual([
        ["rent_2026-11-05", true],
      ]);
      expect(outcome.result?.tierTargets.shortTerm).toBe(held);
    },
  );
});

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

describe("deriveLiveMonth — deposits scheduled for Ledgers (#1359)", () => {
  const novemberEnteredOn = (enteredOn: string) => ({
    budgetLedgerTransactions: {
      everyday: {
        opening: {
          amount: 1000,
          createdAt: "2026-10-01T12:00:00.000Z",
          date: "2026-10-01",
          description: "Opening",
          order: "V",
          type: "deposit",
        },
        pay: {
          amount: 600,
          createdAt: "2026-10-01T12:00:00.000Z",
          date: "2026-11-10",
          description: "Pay",
          order: "V",
          type: "deposit",
        },
      },
    },
    reconciliationAccounts: {
      savings: { name: "Thrifty Savings", tier: "long-term" },
    },
    reconciliations: {
      [NOVEMBER]: {
        accountBalances: { savings: 2000 },
        accountBalancesEnteredOn: { savings: enteredOn },
      },
    },
  });

  it("keeps a posted deposit dated after the stored balances scheduled", async () => {
    useUser(novemberEnteredOn("2026-11-01"));
    const { ledgerFigures, outcome, scheduledDeposits } =
      await deriveNovember();
    expect(scheduledDeposits).toBe(600);
    expect(ledgerFigures.map((f) => f.cashBalance)).toEqual([1000]);
    expect(outcome.result).toMatchObject({
      scheduledDeposits: { amount: 600, notCovered: 0 },
      unallocatedCash: 400,
    });
  });

  it("counts it once the stored balances are newer", async () => {
    useUser(novemberEnteredOn("2026-11-12"));
    const { ledgerFigures, outcome } = await deriveNovember();
    expect(ledgerFigures.map((f) => f.cashBalance)).toEqual([1600]);
    expect(outcome.result?.scheduledDeposits).toBeUndefined();
    expect(outcome.result?.unallocatedCash).toBe(400);
  });
});
