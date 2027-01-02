import { describe, expect, it } from "vitest";

import { moneyToneOf } from "@/components/money-tone/money-tone";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

describe("moneyToneOf", () => {
  it("is in for a deposit", () => {
    expect(moneyToneOf({ type: Deposit })).toBe("in");
  });

  it("is out for an expense", () => {
    expect(moneyToneOf({ type: Expense })).toBe("out");
  });

  it.each([Deposit, Expense])("is neutral for a transfer's %s", (type) => {
    expect(moneyToneOf({ transferId: "transfer-1", type })).toBe("neutral");
  });

  it.each([Deposit, Expense])(
    "is neutral for an investment move stored as a %s",
    (type) => {
      expect(moneyToneOf({ kind: "investmentMove", type })).toBe("neutral");
    },
  );

  it("is neutral for a starting balance", () => {
    expect(moneyToneOf({ kind: "startingBalance", type: Deposit })).toBe(
      "neutral",
    );
  });
});
