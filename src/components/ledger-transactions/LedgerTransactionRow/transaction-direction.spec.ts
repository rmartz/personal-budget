import { describe, expect, it } from "vitest";

import { transactionDirectionOf } from "@/components/ledger-transactions/LedgerTransactionRow/transaction-direction";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

describe("transactionDirectionOf", () => {
  it("counts a deposit as money in", () => {
    expect(transactionDirectionOf({ type: Deposit, amount: 250 })).toBe("in");
  });

  it("counts an expense as money out", () => {
    expect(transactionDirectionOf({ type: Expense, amount: 40 })).toBe("out");
  });

  it("counts a negative deposit as money out", () => {
    expect(transactionDirectionOf({ type: Deposit, amount: -5 })).toBe("out");
  });

  it("counts a negative expense, a refund, as money in", () => {
    expect(transactionDirectionOf({ type: Expense, amount: -5 })).toBe("in");
  });

  it("counts a starting balance as money in", () => {
    expect(
      transactionDirectionOf({
        type: Deposit,
        amount: 3000,
        kind: "startingBalance",
      }),
    ).toBe("in");
  });

  it("counts the starting balance of a Ledger that starts owing as money out", () => {
    expect(
      transactionDirectionOf({
        type: Deposit,
        amount: -200,
        kind: "startingBalance",
      }),
    ).toBe("out");
  });

  it("gives a $0 starting balance no direction", () => {
    expect(
      transactionDirectionOf({
        type: Deposit,
        amount: 0,
        kind: "startingBalance",
      }),
    ).toBe("none");
  });

  it("counts an investment move as neither in nor out", () => {
    expect(
      transactionDirectionOf({
        type: Deposit,
        amount: 0,
        kind: "investmentMove",
      }),
    ).toBe("moved");
  });
});
