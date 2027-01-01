import { describe, expect, it, vi } from "vitest";

import { getAdminDatabase } from "@/lib/firebase/admin";
import { firebaseToClosedMonth } from "@/lib/firebase/schema/closed-months";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";
import { deriveLiveMonth } from "@/server/data/live-month";
import { buildProfiles } from "@/server/test-user/staging-profiles";

vi.mock("@/lib/firebase/admin", () => ({ getAdminDatabase: vi.fn() }));

/** A record's entries in key order, as RTDB returns them. */
function inKeyOrder(value: unknown): unknown {
  return value === null || typeof value !== "object" || Array.isArray(value)
    ? value
    : Object.fromEntries(
        Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)),
      );
}

/** The value at `path` in `root`, or null, as RTDB reads it. */
function valueAt(root: unknown, path: string): unknown {
  let value: unknown = root;
  for (const key of path.split("/").filter(Boolean)) {
    if (value === null || typeof value !== "object") return null;
    value = (value as Record<string, unknown>)[key] ?? null;
  }
  return inKeyOrder(value ?? null);
}

function refAt(root: unknown, path: string): unknown {
  return {
    child: (child: string) => refAt(root, `${path}/${child}`),
    get: () => {
      const value = valueAt(root, path);
      return Promise.resolve({
        exists: () => value !== null,
        val: () => value,
      });
    },
  };
}

/** The Bills as they stood when the months closed. */
const BILLS_AT_CLOSE = {
  "car-insurance": { amount: 650, name: "Car Insurance" },
  electric: { amount: 110, estimated: true, name: "Electric" },
  rent: { amount: 1750, name: "Rent" },
};

/**
 * Those Bills as a Ledger now has them (#1291): each paid on the 27th of
 * `month`, the day its balances were entered, from a deposit that covers
 * them all, so the Ledger adds no cash of its own.
 */
function billsLedger(month: string) {
  const date = `${month}-27`;
  const shared = { createdAt: `${date}T10:00:00.000Z`, date };
  const bills = Object.entries(BILLS_AT_CLOSE);
  return {
    goals: Object.fromEntries(
      bills.map(([id, { amount, name }], index) => [
        id,
        {
          bill: { nextDueOn: "2027-12-27" },
          cadence: { anchorOn: date, every: 1, unit: "month" },
          createdAt: date,
          name,
          periodAmount: amount,
          priority: index + 1,
          refills: true,
        },
      ]),
    ),
    transactions: {
      deposit: {
        ...shared,
        amount: bills.reduce((sum, [, { amount }]) => sum + amount, 0),
        description: "Paycheck",
        order: "V",
        type: "deposit",
      },
      ...Object.fromEntries(
        bills.map(([id, { amount, name, ...rest }]) => [
          id,
          {
            ...shared,
            ...rest,
            amount,
            billDueOn: date,
            description: name,
            goalId: id,
            order: "l",
            type: "expense",
          },
        ]),
      ),
    },
  };
}

/**
 * The outcome as a month closed before per-account targets stored it. The
 * seed's closed months are kept that way, so the Reconcile page's fallback to
 * tier totals has a month to show.
 */
const ACCOUNT_FIGURES = new Set([
  "accountTargets",
  "accountTransfers",
  "primaryAccountId",
  "primaryInferred",
  "tradeAccountId",
]);

function withoutAccountFigures(outcome: ReconciliationOutcome) {
  if (outcome.result === undefined) return outcome;
  return {
    ...outcome,
    result: Object.fromEntries(
      Object.entries(outcome.result).filter(
        ([key]) => !ACCOUNT_FIGURES.has(key),
      ),
    ),
  };
}

/**
 * Days to build the sample data on. Its months follow that day, so these cover
 * both sides of a year's end, the last days of two months and an ordinary day.
 */
const SEED_DAYS = [
  { day: "December 16", now: new Date(2026, 11, 16, 12) },
  { day: "December 31", now: new Date(2026, 11, 31, 23, 59) },
  { day: "January 1", now: new Date(2027, 0, 1) },
  { day: "January 31", now: new Date(2027, 0, 31, 12) },
  { day: "February 28", now: new Date(2027, 1, 28, 12) },
];

describe.each(SEED_DAYS)(
  "the active profile's closed months on $day",
  ({ now }) => {
    const active = buildProfiles(now).active;
    const closedMonths = Object.entries(active.reconciliations).flatMap(
      ([month, { closed, ...record }]) =>
        closed === undefined ? [] : [{ closed, month, record }],
    );

    it.each(closedMonths)(
      "$month keeps the Bill amounts entered for it",
      ({ closed, record }) => {
        const kept = Object.fromEntries(
          firebaseToClosedMonth(closed).expenses.map(({ amount, id }) => [
            id,
            amount,
          ]),
        );
        expect(kept).toMatchObject(record.expenseAmounts ?? {});
      },
    );

    it("holds the outcome the engine works out from its inputs", async () => {
      const [ended] = closedMonths.filter(
        ({ closed }) => "result" in closed.outcome,
      );
      const bounds = monthBounds(ended?.month ?? "");
      if (ended === undefined || bounds === undefined) {
        throw new Error("No closed month has a result");
      }
      const bills = billsLedger(ended.month);
      const setup = {
        ...active,
        budgetLedgers: { ...active.budgetLedgers, bills: { name: "Bills" } },
        budgetLedgerSavingsGoals: {
          ...active.budgetLedgerSavingsGoals,
          bills: bills.goals,
        },
        budgetLedgerTransactions: {
          ...active.budgetLedgerTransactions,
          bills: bills.transactions,
        },
      };
      vi.mocked(getAdminDatabase).mockReturnValue({
        ref: (path: string) => refAt({ users: { "uid-1": setup } }, path),
      } as never);
      // Cut after the month's end, as when it closed: all of it counts.
      const { outcome } = await deriveLiveMonth(
        "uid-1",
        ended.month,
        bounds,
        bounds.end,
      );
      expect(firebaseToClosedMonth(ended.closed).outcome).toEqual(
        withoutAccountFigures(outcome),
      );
    });
  },
);
