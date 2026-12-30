import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { splitWaiting } from "@/lib/reconciliation/waiting-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction>,
): BudgetLedgerTransaction {
  return {
    amount: 500,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    date: "2026-12-10",
    description: "Sample",
    id: "deposit",
    ledgerId: "home",
    order: "V",
    type: Deposit,
    ...overrides,
  };
}

/** Each transaction's id and amount, for balances entered before the 5th. */
function split(...transactions: BudgetLedgerTransaction[]) {
  const { counted, waiting } = splitWaiting({
    depositsBefore: "2026-12-05",
    isPosted: (tx) => tx.date <= "2026-12-20",
    transactions,
  });
  const listed = (txs: BudgetLedgerTransaction[]) =>
    txs.map(({ amount, id }) => [id, amount]);
  return { counted: listed(counted), waiting: listed(waiting) };
}

describe("splitWaiting", () => {
  it("makes a posted deposit dated after the balances wait", () => {
    expect(split(makeTransaction({}))).toEqual({
      counted: [],
      waiting: [["deposit", 500]],
    });
  });

  it.each(["startingBalance", "investmentMove"] as const)(
    "counts a posted %s from its own date",
    (kind) => {
      expect(split(makeTransaction({ kind }))).toEqual({
        counted: [["deposit", 500]],
        waiting: [],
      });
    },
  );

  it("splits a transfer the deposit pays part of", () => {
    const makeHalf = (
      id: string,
      ledgerId: string,
      type: typeof Deposit | typeof Expense,
    ) =>
      makeTransaction({
        amount: 700,
        date: "2026-12-12",
        id,
        ledgerId,
        transferId: "move",
        type,
      });
    expect(
      split(
        makeTransaction({ amount: 400, date: "2026-12-01", id: "held" }),
        makeTransaction({}),
        makeHalf("out", "home", Expense),
        makeHalf("in", "trips", Deposit),
      ),
    ).toEqual({
      counted: [
        ["held", 400],
        ["out", 400],
        ["in", 400],
      ],
      waiting: [
        ["deposit", 500],
        ["out", 300],
        ["in", 300],
      ],
    });
  });

  it("counts a transfer from a Ledger with nothing to arrive", () => {
    const out = makeTransaction({
      date: "2026-12-12",
      id: "out",
      ledgerId: "trips",
      transferId: "move",
      type: Expense,
    });
    expect(split(makeTransaction({}), out).counted).toEqual([["out", 500]]);
  });

  it("counts a transfer dated before the waiting deposit", () => {
    const out = makeTransaction({
      date: "2026-12-08",
      id: "out",
      transferId: "move",
      type: Expense,
    });
    expect(split(makeTransaction({}), out).counted).toEqual([["out", 500]]);
  });

  it("doesn't take an investment move for money the Ledger holds", () => {
    const move = makeTransaction({
      date: "2026-12-01",
      id: "move",
      kind: "investmentMove",
    });
    const out = makeTransaction({
      date: "2026-12-12",
      id: "out",
      transferId: "transfer",
      type: Expense,
    });
    expect(split(makeTransaction({}), move, out).waiting).toEqual([
      ["deposit", 500],
      ["out", 500],
    ]);
  });
});
