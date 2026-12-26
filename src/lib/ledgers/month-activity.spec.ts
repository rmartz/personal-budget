import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  monthActivity,
  monthNet,
  recentTransactions,
} from "@/lib/ledgers/month-activity";

function makeActivityTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 100,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    date: "2026-12-05",
    description: "Paycheck",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

const EXPENSE = BudgetLedgerTransactionType.Expense;

const goalTransferOut = makeActivityTransaction({
  amount: 70,
  goalId: "goal-1",
  id: "tx-out",
  transferId: "move-1",
  type: EXPENSE,
});
const goalTransferIn = makeActivityTransaction({
  amount: 70,
  goalId: "goal-2",
  id: "tx-in",
  transferId: "move-2",
});

describe("monthActivity", () => {
  it("sums the month's deposits and spending", () => {
    const activity = monthActivity(
      [
        makeActivityTransaction({ amount: 250 }),
        makeActivityTransaction({ amount: 40, id: "tx-2", type: EXPENSE }),
        makeActivityTransaction({ amount: 15, id: "tx-3", type: EXPENSE }),
      ],
      "2026-12",
    );
    expect(activity).toEqual({ deposits: 250, spending: 55 });
  });

  it("leaves out other months", () => {
    const activity = monthActivity(
      [makeActivityTransaction({ amount: 250, date: "2026-11-30" })],
      "2026-12",
    );
    expect(activity).toEqual({ deposits: 0, spending: 0 });
  });

  it("leaves out a starting balance", () => {
    const activity = monthActivity(
      [makeActivityTransaction({ amount: 900, kind: "startingBalance" })],
      "2026-12",
    );
    expect(activity.deposits).toBe(0);
  });

  it("leaves a moved goal's transfer out of spending", () => {
    const activity = monthActivity([goalTransferOut], "2026-12");
    expect(activity.spending).toBe(0);
  });

  it("leaves a moved goal's transfer out of deposits", () => {
    const activity = monthActivity([goalTransferIn], "2026-12");
    expect(activity.deposits).toBe(0);
  });

  it("counts a transfer out as negative transfers", () => {
    const activity = monthActivity([goalTransferOut], "2026-12");
    expect(activity.transfers).toBe(-70);
  });

  it("nets transfers in and out", () => {
    const activity = monthActivity(
      [goalTransferOut, { ...goalTransferIn, amount: 25, id: "tx-in-2" }],
      "2026-12",
    );
    expect(activity.transfers).toBe(-45);
  });

  it("has no transfers in a month without one", () => {
    const activity = monthActivity(
      [makeActivityTransaction(), { ...goalTransferOut, date: "2026-11-30" }],
      "2026-12",
    );
    expect(activity.transfers).toBeUndefined();
  });
});

describe("monthNet", () => {
  it("is money in less money out", () => {
    expect(monthNet({ deposits: 800, spending: 40 })).toBe(760);
  });

  it("counts transfers to and from other ledgers", () => {
    expect(monthNet({ deposits: 100, spending: 0, transfers: -30 })).toBe(70);
  });

  it("never reads float dust as a change", () => {
    expect(monthNet({ deposits: 0.1 + 0.2, spending: 0.3 })).toBe(0);
  });
});

describe("recentTransactions", () => {
  it("lists the latest first, up to the count", () => {
    const recent = recentTransactions(
      [
        makeActivityTransaction({ date: "2026-12-01", id: "old" }),
        makeActivityTransaction({ date: "2026-12-09", id: "new" }),
        makeActivityTransaction({ date: "2026-12-05", id: "mid" }),
      ],
      2,
    );
    expect(recent.map((tx) => tx.id)).toEqual(["new", "mid"]);
  });
});
