import { describe, expect, it, vi } from "vitest";

import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { deriveLiveMonth } from "@/server/data/live-month";
import { storeUser } from "@/server/data/live-month-tests/fixtures";

vi.mock("@/lib/firebase/admin", () => ({ getAdminDatabase: vi.fn() }));

describe("deriveLiveMonth — cash before a sale (#1432)", () => {
  const makeStoredTransaction = (
    amount: number,
    date: string,
    type: string,
  ) => ({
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
          opening: makeStoredTransaction(1500, "2026-12-01", "deposit"),
          rent: makeStoredTransaction(800, "2027-01-10", "expense"),
          ...(posture === "conservative"
            ? {}
            : { pay: makeStoredTransaction(800, "2027-02-01", "deposit") }),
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
