import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

import {
  createLedger,
  deleteLedger,
  getLedger,
  getLedgerBalance,
  listLedgers,
  updateLedger,
} from "./ledgers";

const child = vi.fn();
const get = vi.fn();
const set = vi.fn();
const update = vi.fn();
const push = vi.fn();
const pushedSet = vi.fn();
const ref = vi.fn();

const refObject = { child, get, set, update, push };

beforeEach(() => {
  child.mockReturnValue(refObject);
  ref.mockReturnValue(refObject);
  push.mockReturnValue({ key: "generated-id", set: pushedSet });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("listLedgers", () => {
  const ledgersGet = vi.fn();
  const transactionsGet = vi.fn();

  beforeEach(() => {
    ledgersGet.mockResolvedValue({ exists: () => false });
    transactionsGet.mockResolvedValue({ exists: () => false });
    child.mockImplementation((path: string) =>
      path === "budgetLedgers" ? { get: ledgersGet } : refObject,
    );
    ref.mockImplementation((path: string) =>
      path.endsWith("/budgetLedgerTransactions")
        ? { get: transactionsGet }
        : refObject,
    );
  });

  function storeLedgers(data: Record<string, unknown>) {
    ledgersGet.mockResolvedValue({ exists: () => true, val: () => data });
  }

  it("scopes the query to the caller's user subtree", async () => {
    await listLedgers("uid-1");
    expect(ref).toHaveBeenCalledWith("users/uid-1");
    expect(child).toHaveBeenCalledWith("budgetLedgers");
  });

  it("returns an empty array when the user has no ledgers", async () => {
    expect(await listLedgers("uid-1")).toEqual([]);
  });

  it("maps stored ledgers to domain ledgers", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: 300 } });
    expect(await listLedgers("uid-1")).toEqual([
      {
        id: "ledger-a",
        name: "Groceries",
        cashCap: 300,
        cashBalance: 0,
        investmentBalance: 0,
      },
    ]);
  });

  it("skips malformed records without failing the entire list", async () => {
    storeLedgers({
      "ledger-good": { name: "Groceries", cashCap: 300 },
      "ledger-bad": { invalid: true },
    });
    expect((await listLedgers("uid-1")).map((ledger) => ledger.id)).toEqual([
      "ledger-good",
    ]);
  });

  it("computes each ledger's balance, overflowing a capped ledger into investment", async () => {
    storeLedgers({
      "ledger-a": { name: "Groceries", cashCap: 300 },
      "ledger-b": { name: "Rent", cashCap: null },
    });
    transactionsGet.mockResolvedValue({
      exists: () => true,
      val: () => ({
        "ledger-a": {
          "tx-a": {
            type: BudgetLedgerTransactionType.Deposit,
            date: "2026-12-01T00:00:00.000Z",
            amount: 500,
            description: "Paycheck",
          },
        },
      }),
    });
    const result = await listLedgers("uid-1");
    expect(
      result.map(({ id, cashBalance, investmentBalance }) => ({
        id,
        cashBalance,
        investmentBalance,
      })),
    ).toEqual([
      { id: "ledger-a", cashBalance: 300, investmentBalance: 200 },
      { id: "ledger-b", cashBalance: 0, investmentBalance: 0 },
    ]);
  });

  it("attaches each ledger's latest transaction as lastActivity", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: 300 } });
    transactionsGet.mockResolvedValue({
      exists: () => true,
      val: () => ({
        "ledger-a": {
          "tx-a": {
            type: BudgetLedgerTransactionType.Expense,
            date: "2026-12-03T00:00:00.000Z",
            amount: 42,
            description: "Groceries",
          },
        },
      }),
    });
    const [ledger] = await listLedgers("uid-1");
    expect(ledger?.lastActivity).toEqual({
      date: new Date("2026-12-03T00:00:00.000Z"),
      amount: -42,
    });
  });
});

describe("getLedger", () => {
  it("returns undefined when the ledger does not exist", async () => {
    get.mockResolvedValue({ exists: () => false });
    expect(await getLedger("uid-1", "missing")).toBeUndefined();
  });

  it("maps the stored ledger when it exists", async () => {
    get.mockResolvedValue({
      exists: () => true,
      val: () => ({ name: "Rent", cashCap: null }),
    });
    expect(await getLedger("uid-1", "ledger-a")).toEqual({
      id: "ledger-a",
      name: "Rent",
      cashCap: undefined,
    });
  });
});

describe("getLedgerBalance", () => {
  it("returns undefined when the ledger does not exist", async () => {
    get.mockResolvedValue({ exists: () => false });
    expect(await getLedgerBalance("uid-1", "missing")).toBeUndefined();
  });

  it("splits deposits across cash and investment using the cash cap", async () => {
    get
      .mockResolvedValueOnce({
        exists: () => true,
        val: () => ({ name: "Savings", cashCap: 300 }),
      })
      .mockResolvedValueOnce({
        exists: () => true,
        val: () => ({
          "tx-a": {
            type: BudgetLedgerTransactionType.Deposit,
            date: "2026-01-15T00:00:00.000Z",
            amount: 500,
            description: "Paycheck",
          },
        }),
      });
    expect(await getLedgerBalance("uid-1", "ledger-a")).toEqual({
      id: "ledger-a",
      name: "Savings",
      cashCap: 300,
      cashBalance: 300,
      investmentBalance: 200,
    });
  });
});

describe("createLedger", () => {
  it("writes the converted ledger under the user's subtree", async () => {
    await createLedger("uid-1", { name: "Rent", cashCap: 100 });
    expect(ref).toHaveBeenCalledWith("users/uid-1");
    expect(pushedSet).toHaveBeenCalledWith({ name: "Rent", cashCap: 100 });
  });

  it("returns the created ledger with the generated id", async () => {
    const result = await createLedger("uid-1", { name: "Rent" });
    expect(result).toEqual({
      id: "generated-id",
      name: "Rent",
      cashCap: undefined,
    });
  });
});

describe("updateLedger", () => {
  it("writes only the provided fields, clearing cash cap with null", async () => {
    await updateLedger("uid-1", "ledger-a", { name: "New", cashCap: null });
    expect(child).toHaveBeenCalledWith("budgetLedgers/ledger-a");
    expect(update).toHaveBeenCalledWith({ name: "New", cashCap: null });
  });
});

describe("deleteLedger", () => {
  it("fans out the delete across the ledger's related paths", async () => {
    await deleteLedger("uid-1", "ledger-a");
    expect(update).toHaveBeenCalledWith({
      "budgetLedgers/ledger-a": null,
      "budgetLedgerTransactions/ledger-a": null,
      "budgetLedgerSavingsGoals/ledger-a": null,
    });
  });
});
