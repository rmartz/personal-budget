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
  // Every month is in range, for `listReconciliations`.
  const inRange = { endAt: () => refAt(root, path) };
  return {
    child: (child: string) => refAt(root, `${path}/${child}`),
    orderByKey: () => ({ startAt: () => inRange }),
    get: () =>
      Promise.resolve({ exists: () => value !== null, val: () => value }),
  };
}

/** Stores `user` with one ledger, so reading the ledgers creates none. */
function storeUser(user: Record<string, unknown>) {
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
    storeUser({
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
    storeUser({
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
    storeUser({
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
    storeUser({
      reconciliationAccounts: twoCheckings,
      reconciliations: balances,
      settings: { primaryAccountId: "thrift" },
    });

    const { outcome } = await deriveNovember();

    expect(outcome.result?.primaryAccountId).toBe("thrift");
  });

  it("infers it from the balances when none is chosen", async () => {
    storeUser({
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
      storeUser({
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
    storeUser(novemberEnteredOn("2026-11-01"));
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
    storeUser(novemberEnteredOn("2026-11-12"));
    const { ledgerFigures, outcome } = await deriveNovember();
    expect(ledgerFigures.map((f) => f.cashBalance)).toEqual([1600]);
    expect(outcome.result?.scheduledDeposits).toBeUndefined();
    expect(outcome.result?.unallocatedCash).toBe(400);
  });
});

describe("deriveLiveMonth — cash before a sale (#1432)", () => {
  const tx = (amount: number, date: string, type: string) => ({
    amount,
    createdAt: `${date}T12:00:00.000Z`,
    date,
    description: "Sample",
    order: "V",
    type,
  });

  const planFebruary = async (
    posture: string,
    extra: Record<string, unknown> = {},
    january: Record<string, unknown> = {},
  ) => {
    storeUser({
      budgetLedgers: { everyday: { cashCap: 500, name: "Everyday" } },
      budgetLedgerTransactions: {
        everyday: {
          opening: tx(1500, "2026-12-01", "deposit"),
          rent: tx(800, "2027-01-10", "expense"),
          ...(posture === "conservative"
            ? {}
            : { pay: tx(800, "2027-02-01", "deposit") }),
        },
      },
      investmentAccounts: {
        stocks: { name: "Rearguard Brokerage", targetPercent: 100 },
      },
      reconciliationAccounts: {
        checking: { name: "Pursue Checking", tier: "short-term" },
      },
      reconciliations: {
        "2027-01": january,
        "2027-02": {
          accountBalances: { checking: 5500 },
          accountBalancesEnteredOn: { checking: "2027-02-01" },
          holdingBalances: { stocks: 1000 },
        },
      },
      settings: { reconciliationPosture: posture },
      ...extra,
    });
    const bounds = monthBounds("2027-02");
    if (!bounds) throw new Error("Not a month");
    const { outcome } = await deriveLiveMonth(
      "uid-1",
      "2027-02",
      bounds,
      "2027-02-01",
    );
    return outcome.result?.trade;
  };

  it("leaves what January didn't sell under Conservative", async () => {
    expect(await planFebruary("conservative")).toMatchObject({
      amount: 0,
      kept: 300,
    });
  });

  it.each(["aggressive", "balanced"])(
    "fills February's buy with what January didn't sell under %s",
    async (posture) => {
      const values = {
        "2027-02-01_stocks": {
          date: "2027-02-01",
          holdingId: "stocks",
          recordedAt: "2027-02-01T12:00:00.000Z",
          value: 1000,
        },
      };
      expect(
        await planFebruary(posture, { holdingValues: values }),
      ).toMatchObject({ amount: 0, buyAlreadyHeld: 300 });
    },
  );

  it("keeps it when a gain was sold from balances entered early", async () => {
    const sale = {
      amount: 400,
      createdAt: "2027-01-02T12:00:00.000Z",
      date: "2027-01-02",
      holdingId: "stocks",
      kind: "sell",
    };
    expect(
      await planFebruary(
        "conservative",
        { investmentTrades: { sale } },
        {
          holdingBalances: { stocks: 1400 },
          holdingBalancesUpdatedAt: { stocks: "2026-12-31T12:00:00.000Z" },
        },
      ),
    ).toMatchObject({ amount: 0, kept: 300 });
  });
});
