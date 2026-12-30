import { describe, expect, it, vi } from "vitest";

import { ledgerBudgetsList } from "@/components/ledger-detail/ledger-budgets-list";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const shared = {
  closedPeriods: [],
  fundedAmount: 100,
  ledgerId: "ledger-1",
  owedAmount: 0,
  purchases: [],
  refills: true as const,
};

const phone: FundedBudget = {
  ...shared,
  bill: { isFixed: true, nextDueOn: "2027-01-15" },
  cadence: { anchorOn: "2027-01-15", every: 1, unit: "month" },
  id: "phone",
  name: "Phone",
  periodAmount: 60,
  priority: 1,
};

const food: FundedBudget = {
  ...shared,
  id: "food",
  monthlyAmount: 60,
  name: "Eating Out",
  priority: 2,
};

function listOf(withBills: boolean, isFundingKnown = true) {
  return ledgerBudgetsList({
    bills: withBills
      ? { accounts: [], cards: [], onAdd: vi.fn(), onEdit: vi.fn() }
      : undefined,
    isFundingKnown,
    ledger: {},
    onEdit: vi.fn(),
    openBudgets: [phone, food],
    postedThrough: "2026-12-28",
    transactions: [],
    unused: new Set(),
  });
}

describe("ledgerBudgetsList (#1291)", () => {
  it("gives each Bill its row facts", () => {
    expect([...(listOf(true).bills?.facts.keys() ?? [])]).toEqual(["phone"]);
  });

  it("works out the hint for the month being shown", () => {
    expect(listOf(true).bills?.hintMonth).toBe("2026-12");
  });

  it("totals the Bills' and the budgets' targets for the month being shown", () => {
    const { monthlyTargets } = listOf(true);
    expect(monthlyTargets?.bills?.thisMonth.month).toBe("2026-12");
    expect(monthlyTargets?.budgets).toEqual({
      nextMonth: { amount: 60, month: "2027-01" },
      thisMonth: { amount: 60, month: "2026-12" },
    });
  });

  it("leaves out the Bills' target when a record couldn't be read", () => {
    const { monthlyTargets } = listOf(true, false);
    expect(monthlyTargets?.bills).toBeUndefined();
    expect(monthlyTargets?.budgets).toBeDefined();
  });

  it("has no Bills part when the page passes none", () => {
    expect(listOf(false)).not.toHaveProperty("bills");
  });
});
