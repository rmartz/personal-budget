import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(),
}));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { getBillHistory, listBills } from "@/server/data/bills";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllSavingsGoals } from "@/server/data/savings-goals";
import { listAllTransactions } from "@/server/data/transactions";

const TODAY = "2027-01-10";

function bill(
  id: string,
  dueOn: string,
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    ...makeGoal({ id, ledgerId: "home", name: id }),
    bill: { nextDueOn: dueOn },
    cadence: { anchorOn: dueOn, every: 1, unit: "month" },
    periodAmount: 50,
    refills: true,
    targetAmount: undefined,
    ...overrides,
  };
}

function transaction(
  id: string,
  date: string,
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 50,
    createdAt: new Date(`${date}T12:00:00.000Z`),
    date,
    description: id,
    id,
    ledgerId: "home",
    order: "V",
    type: BudgetLedgerTransactionType.Expense,
    ...overrides,
  };
}

function payment(goalId: string, date: string, estimated?: true) {
  return transaction(`${goalId}_${date}`, date, {
    billDueOn: date,
    goalId,
    ...(estimated ? { estimated } : {}),
  });
}

beforeEach(() => {
  vi.mocked(listLedgerRecords).mockResolvedValue([
    { cashCap: undefined, id: "home", name: "Home" },
    { cashCap: undefined, id: "pets", name: "Pets" },
    { cashCap: undefined, id: "trips", name: "Trips" },
  ]);
  vi.mocked(listAllTransactions).mockResolvedValue([]);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("listBills", () => {
  it("lists Ledger by Ledger, the next due first, then by name", async () => {
    vi.mocked(listAllSavingsGoals).mockResolvedValue([
      bill("vet", "2027-01-11", { ledgerId: "pets" }),
      bill("water", "2027-01-20"),
      bill("rent", "2027-01-15"),
      bill("electric", "2027-01-20"),
    ]);
    const bills = await listBills("uid-1", TODAY);
    expect(bills.map((b) => `${b.ledgerName}: ${b.bill.id}`)).toEqual([
      "Home: rent",
      "Home: electric",
      "Home: water",
      "Pets: vet",
    ]);
  });

  it("leaves out goals, plain Budgets and deleted Bills", async () => {
    vi.mocked(listAllSavingsGoals).mockResolvedValue([
      makeGoal({ id: "trip", ledgerId: "home" }),
      bill("food", "2027-01-15", { bill: undefined }),
      bill("gone", "2027-01-15", { deletedAt: "2027-01-02" }),
    ]);
    expect(await listBills("uid-1", TODAY)).toEqual([]);
  });

  it("reads only the caller's records", async () => {
    vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
    await listBills("uid-7", TODAY);
    expect([
      vi.mocked(listAllSavingsGoals).mock.lastCall,
      vi.mocked(listLedgerRecords).mock.lastCall,
      vi.mocked(listAllTransactions).mock.lastCall,
    ]).toEqual([["uid-7"], ["uid-7"], ["uid-7"]]);
  });
});

describe("getBillHistory", () => {
  beforeEach(() => {
    vi.mocked(listAllSavingsGoals).mockResolvedValue([
      bill("rent", "2027-03-15"),
      bill("electric", "2027-03-20"),
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([
      payment("rent", "2026-12-15"),
      payment("rent", "2027-02-15", true),
      payment("rent", "2027-01-10"),
      payment("electric", "2027-01-05"),
      // Spent from the Bill's Budget by hand: not one of its payments.
      transaction("deposit-fee", "2027-01-06", { goalId: "rent" }),
    ]);
  });

  it("lists the Bill's own payments, latest first", async () => {
    const history = await getBillHistory("uid-1", "rent", TODAY);
    expect(
      history?.payments.map((p) => [p.date, p.isPosted, p.estimated]),
    ).toEqual([
      ["2027-02-15", false, true],
      ["2027-01-10", true, false],
      ["2026-12-15", true, false],
    ]);
  });

  it("gives the Bill as the list does", async () => {
    const { payments, ...entry } =
      (await getBillHistory("uid-1", "rent", TODAY)) ?? {};
    expect(payments).toHaveLength(3);
    expect(await listBills("uid-1", TODAY)).toContainEqual(entry);
  });

  it("is undefined for a Bill that doesn't exist", async () => {
    expect(await getBillHistory("uid-1", "nope", TODAY)).toBeUndefined();
  });
});
