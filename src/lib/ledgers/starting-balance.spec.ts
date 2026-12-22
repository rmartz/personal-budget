import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
  firebaseToBudgetLedgerTransaction,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  assertNotStartingBalance,
  editableStartingPartsOf,
  isStartingBalanceOpen,
  startingBalanceOf,
  startingDayOf,
  startingPartsOf,
} from "@/lib/ledgers/starting-balance";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { calculateMonthlyInvestmentTarget } from "@/lib/reconciliation/monthly-investment-target";

function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 1500,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    date: "2026-12-10",
    description: "Starting balance",
    id: "tx-1",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

const startingBalance = makeTransaction({
  investedAmount: 1000,
  kind: "startingBalance",
});

describe("startingBalanceOf", () => {
  it("makes one starting-balance deposit of cash and invested together", () => {
    expect(
      startingBalanceOf({
        startedOn: "2026-12-21",
        startingCash: 250.5,
        startingInvested: 1000,
      }),
    ).toMatchObject({
      amount: 1250.5,
      date: "2026-12-21",
      investedAmount: 1000,
      kind: "startingBalance",
      type: BudgetLedgerTransactionType.Deposit,
    });
  });

  it("leaves out the invested part when there is none", () => {
    expect(
      startingBalanceOf({ startedOn: "2026-12-21", startingCash: 250 }),
    ).not.toHaveProperty("investedAmount");
  });

  it("makes none when there is no money", () => {
    expect(
      startingBalanceOf({ startedOn: "2026-12-21", startingCash: 0 }),
    ).toBeUndefined();
  });

  it("makes a negative deposit for negative starting cash (#1155)", () => {
    expect(
      startingBalanceOf({ startedOn: "2026-12-21", startingCash: -250 }),
    ).toMatchObject({ amount: -250, kind: "startingBalance" });
  });

  it("keeps both parts when they cancel out to $0", () => {
    expect(
      startingBalanceOf({
        startedOn: "2026-12-21",
        startingCash: -1000,
        startingInvested: 1000,
      }),
    ).toMatchObject({ amount: 0, investedAmount: 1000 });
  });
});

describe("isStartingBalanceOpen", () => {
  const now = new Date("2027-01-15T12:00:00.000Z");

  it("is open during the month of its day", () => {
    expect(isStartingBalanceOpen("2027-01-02", now)).toBe(true);
  });

  it("closes once that month has ended everywhere", () => {
    expect(isStartingBalanceOpen("2026-12-10", now)).toBe(false);
  });

  it("closes once the server has closed that month", () => {
    expect(isStartingBalanceOpen("2027-01-02", now, true)).toBe(false);
  });

  it("is closed when the day isn't known", () => {
    expect(isStartingBalanceOpen(undefined, now)).toBe(false);
  });
});

describe("startingDayOf", () => {
  it("is the ledger's creation day", () => {
    expect(startingDayOf({ createdOn: "2027-01-03" }, startingBalance)).toBe(
      "2027-01-03",
    );
  });

  it("falls back to its starting balance's day on an older ledger", () => {
    expect(startingDayOf({}, startingBalance)).toBe("2026-12-10");
  });
});

describe("editableStartingPartsOf", () => {
  const now = new Date("2027-01-15T12:00:00.000Z");

  it("is $0 each on a ledger with none during its creation month", () => {
    expect(
      editableStartingPartsOf({ createdOn: "2027-01-03" }, [], now),
    ).toEqual({ cash: 0, invested: 0 });
  });

  it("is undefined with no creation day and no starting balance", () => {
    expect(editableStartingPartsOf({}, [], now)).toBeUndefined();
  });

  it("is undefined once the server has closed the month", () => {
    expect(
      editableStartingPartsOf({ createdOn: "2027-01-03" }, [], now, true),
    ).toBeUndefined();
  });
});

describe("startingPartsOf", () => {
  it("splits a starting balance into its cash and invested parts", () => {
    expect(startingPartsOf(startingBalance)).toEqual({
      cash: 500,
      invested: 1000,
    });
  });
});

describe("assertNotStartingBalance", () => {
  it("refuses a starting balance", () => {
    expect(() => {
      assertNotStartingBalance(startingBalance);
    }).toThrow("Edit ledger");
  });

  it("lets another deposit through", () => {
    expect(() => {
      assertNotStartingBalance({ kind: "oneOff" });
    }).not.toThrow();
  });
});

describe("startingInvestedOf", () => {
  it("is a starting balance's invested part", () => {
    expect(startingInvestedOf(startingBalance)).toBe(1000);
  });

  it("may exceed the deposit's amount when the cash part is negative", () => {
    expect(startingInvestedOf({ ...startingBalance, amount: 400 })).toBe(1000);
  });

  it("ignores an invested part on any other deposit", () => {
    expect(startingInvestedOf({ ...startingBalance, kind: "oneOff" })).toBe(0);
  });
});

describe("investedAmount storage", () => {
  it("round-trips on a starting balance", () => {
    const { id, ledgerId, ...rest } = startingBalance;
    expect(
      firebaseToBudgetLedgerTransaction(
        id,
        ledgerId,
        budgetLedgerTransactionToFirebase(rest),
      ).investedAmount,
    ).toBe(1000);
  });

  it("is dropped from a deposit that isn't a starting balance", () => {
    expect(
      budgetLedgerTransactionToFirebase({
        ...startingBalance,
        kind: "oneOff",
      }),
    ).not.toHaveProperty("investedAmount");
  });
});

describe("a starting balance in the ledger's balance", () => {
  it("puts its invested part straight into investments, under the cap", () => {
    expect(
      calculateLedgerBalance({
        ledger: { cashCap: 2000 },
        transactions: [startingBalance],
      }),
    ).toEqual({ cashBalance: 500, investmentBalance: 1000 });
  });

  it("keeps its cash as cash past the cap (#1136)", () => {
    expect(
      calculateLedgerBalance({
        ledger: { cashCap: 200 },
        transactions: [startingBalance],
      }),
    ).toEqual({ cashBalance: 500, investmentBalance: 1000 });
  });

  it("is spent from its cash before its investments on the same day", () => {
    expect(
      calculateLedgerBalance({
        ledger: {},
        transactions: [
          startingBalance,
          makeTransaction({
            amount: 700,
            id: "tx-2",
            type: BudgetLedgerTransactionType.Expense,
          }),
        ],
      }),
    ).toEqual({ cashBalance: 0, investmentBalance: 800 });
  });

  it("repays overspent cash from its invested part first", () => {
    expect(
      calculateLedgerBalance({
        ledger: {},
        transactions: [
          makeTransaction({
            amount: 100,
            date: "2026-12-01",
            id: "tx-0",
            type: BudgetLedgerTransactionType.Expense,
          }),
          makeTransaction({
            amount: 1000,
            investedAmount: 1000,
            kind: "startingBalance",
          }),
        ],
      }),
    ).toEqual({ cashBalance: 0, investmentBalance: 900 });
  });

  it("lets the day's own cash repay overspending before its invested part", () => {
    expect(
      calculateMonthlyInvestmentTarget({
        ledger: { cashCap: 1000 },
        startingCashBalance: -200,
        startingInvestmentBalance: 0,
        transactions: [startingBalance],
      }),
    ).toEqual({ netInvestmentTarget: 0 });
  });

  it("counts its invested part as no buy in the month's target", () => {
    expect(
      calculateMonthlyInvestmentTarget({
        ledger: { cashCap: 2000 },
        startingCashBalance: 0,
        startingInvestmentBalance: 0,
        transactions: [startingBalance],
      }),
    ).toEqual({ netInvestmentTarget: 0 });
  });

  it("counts its cash past the cap as no buy (#1136)", () => {
    expect(
      calculateMonthlyInvestmentTarget({
        ledger: { cashCap: 200 },
        startingCashBalance: 0,
        startingInvestmentBalance: 0,
        transactions: [startingBalance],
      }),
    ).toEqual({ netInvestmentTarget: 0 });
  });
});
