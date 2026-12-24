import { describe, expect, it } from "vitest";

import { editSpendOf } from "@/components/ledger-transactions/EditTransactionDialog/edit-spend";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

const fuel = {
  createdAt: "2026-01-01",
  id: "fuel",
  kind: "budget" as const,
  name: "Fuel",
};

// A $40 expense from a budget, on a ledger that is short without it.
const edit = {
  amount: "40",
  budgetAvailable: { amounts: { fuel: 10 }, month: "2026-12" },
  budgetId: "fuel",
  budgets: [fuel],
  date: "2026-12-10",
  initialAmount: 40,
  initialBudgetId: "fuel",
  initialDate: "2026-12-10",
  ledgerSpend: makeSpendLedger(20),
};

describe("editSpendOf", () => {
  it("says nothing for an expense from a budget no longer offered", () => {
    expect(editSpendOf({ ...edit, budgets: [] })).toBeUndefined();
  });

  it("says nothing while the amount is blank", () => {
    expect(editSpendOf({ ...edit, amount: "" })).toBeUndefined();
  });

  it("says what a larger amount does", () => {
    expect(editSpendOf({ ...edit, amount: "50" })?.outcome.belowZero).toBe(30);
  });
});
