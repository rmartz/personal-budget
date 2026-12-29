import { describe, expect, it } from "vitest";

import {
  deleteBelowZeroFor,
  editOutcomeContextFor,
} from "@/components/ledger-transactions/edit-outcome";
import type { CalendarDay } from "@/lib/calendar-day";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { makeSpendTransaction } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const setAside = {
  ...makeSpendTransaction(
    BudgetLedgerTransactionType.Deposit,
    300,
    "2026-12-01",
  ),
  id: "set-aside",
};
const repairs = {
  ...makeSpendTransaction(
    BudgetLedgerTransactionType.Expense,
    220,
    "2026-12-10",
  ),
  id: "repairs",
};

// $300 in and $220 spent, read whole.
const input = {
  ledger: {},
  posted: [setAside, repairs],
  postedThrough: "2026-12-28",
  records: [],
  scheduled: [],
};

function makeMove(id: string, investedChange: number, date: CalendarDay) {
  return {
    ...makeSpendTransaction(BudgetLedgerTransactionType.Deposit, 0, date),
    id,
    investedChange,
    kind: "investmentMove" as const,
  };
}

// A $100 cap leaves $100 cash and $200 invested of the $300; $150 moves back
// to cash, and all $250 of cash then goes into Investments.
const back = makeMove("back", -150, "2026-12-05");
const movedLedger = {
  ...input,
  ledger: { cashCap: 100 },
  posted: [setAside, back, makeMove("in", 250, "2026-12-10")],
};

describe("deleteBelowZeroFor", () => {
  it("says how far below zero deleting a deposit takes cash", () => {
    expect(deleteBelowZeroFor(input)?.("set-aside")).toBe(220);
  });

  it("says how far below zero deleting a move back to cash takes cash", () => {
    expect(deleteBelowZeroFor(movedLedger)?.("back")).toBe(150);
  });

  it("says nothing for deleting a move back that cash didn't need", () => {
    const roomy = { ...movedLedger, posted: [setAside, back] };
    expect(deleteBelowZeroFor(roomy)?.("back")).toBe(0);
  });

  it("says nothing for deleting a move into Investments", () => {
    expect(deleteBelowZeroFor(movedLedger)?.("in")).toBe(0);
  });

  it("says nothing for deleting an expense", () => {
    expect(deleteBelowZeroFor(input)?.("repairs")).toBe(0);
  });

  it("says nothing for one side of a transfer", () => {
    const transfer = {
      ...input,
      posted: [{ ...setAside, transferId: "t" }, repairs],
    };
    expect(deleteBelowZeroFor(transfer)?.("set-aside")).toBe(0);
  });

  it("checks nothing while the ledger isn't read whole", () => {
    expect(deleteBelowZeroFor({ ...input, ledger: undefined })).toBeUndefined();
  });
});

describe("editOutcomeContextFor", () => {
  it("checks a deposit's edit against the ledger", () => {
    expect(
      editOutcomeContextFor(setAside, input).depositChange?.depositId,
    ).toBe("set-aside");
  });

  it("checks an expense's edit as a spend, not a deposit", () => {
    const context = editOutcomeContextFor(repairs, input);
    expect(context.depositChange).toBeUndefined();
    expect(context.ledgerSpend).toBeDefined();
  });

  it("checks nothing for one side of a transfer", () => {
    expect(
      editOutcomeContextFor({ ...setAside, transferId: "t" }, input),
    ).toEqual({});
  });
});
