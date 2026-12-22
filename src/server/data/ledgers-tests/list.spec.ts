import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { DEFAULT_LEDGER_NAME } from "@/lib/ledgers/default-ledger";
import { type LedgerSummary, listLedgers } from "@/server/data/ledgers";

const child = vi.fn();
const get = vi.fn();
const set = vi.fn();
const update = vi.fn();
const push = vi.fn();
const pushedSet = vi.fn();
const ref = vi.fn();

const refObject = { child, get, set, update, push };

// The browser's today, which the balances are cut at (#1157).
const TODAY = "2026-12-22";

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
  const ledgersTransaction = vi.fn();

  // The first read finds nothing. The transaction then runs against `current`,
  // which another tab may have written since, and the second read finds the
  // result.
  function storedAtCommit(current: unknown) {
    ledgersTransaction.mockImplementation(
      (update: (current: unknown) => unknown) => {
        const stored = update(current) ?? current;
        ledgersGet.mockResolvedValue({ exists: () => true, val: () => stored });
        return Promise.resolve();
      },
    );
  }

  beforeEach(() => {
    storedAtCommit(null);
    ledgersGet.mockResolvedValue({ exists: () => false });
    transactionsGet.mockResolvedValue({ exists: () => false });
    child.mockImplementation((path: string) =>
      path === "budgetLedgers"
        ? { get: ledgersGet, push, transaction: ledgersTransaction }
        : refObject,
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
    await listLedgers("uid-1", TODAY);
    expect(ref).toHaveBeenCalledWith("users/uid-1");
    expect(child).toHaveBeenCalledWith("budgetLedgers");
  });

  it("gives a user with no ledgers one empty default ledger", async () => {
    expect(await listLedgers("uid-1", TODAY)).toEqual([
      {
        id: "generated-id",
        name: DEFAULT_LEDGER_NAME,
        cashCap: undefined,
        createdOn: expect.any(String) as unknown,
        cashBalance: 0,
        investmentBalance: 0,
      },
    ]);
  });

  it("returns the ledger another request created first, not a second one", async () => {
    storedAtCommit({ "ledger-other-tab": { name: "Everyday" } });
    expect(
      (await listLedgers("uid-1", TODAY)).map((ledger) => ledger.id),
    ).toEqual(["ledger-other-tab"]);
  });

  // Dated the earliest day it is anywhere, so its starting balance (#849)
  // can be set until that month has ended everywhere.
  it("stores the default ledger in the documented shape", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-01T05:00:00.000Z") });
    await listLedgers("uid-1", TODAY);
    vi.useRealTimers();
    const update = ledgersTransaction.mock.calls[0]?.[0] as (
      current: unknown,
    ) => unknown;
    expect(update(null)).toEqual({
      "generated-id": {
        name: DEFAULT_LEDGER_NAME,
        cashCap: null,
        createdOn: "2026-12-31",
      },
    });
  });

  it("returns what is stored when another write aborts the creation", async () => {
    ledgersTransaction.mockImplementation(() => {
      storeLedgers({ "ledger-new": { name: "Groceries" } });
      return Promise.reject(new Error("set"));
    });
    expect(
      (await listLedgers("uid-1", TODAY)).map((ledger) => ledger.id),
    ).toEqual(["ledger-new"]);
  });

  it("fails when the creation fails and leaves no ledger", async () => {
    ledgersTransaction.mockRejectedValue(new Error("unavailable"));
    await expect(listLedgers("uid-1", TODAY)).rejects.toThrow("unavailable");
  });

  it("creates no default ledger for a user who has ledgers", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries" } });
    await listLedgers("uid-1", TODAY);
    expect(ledgersTransaction).not.toHaveBeenCalled();
  });

  it("creates no default ledger beside ledgers it can't read", async () => {
    storeLedgers({ "ledger-bad": { invalid: true } });
    await listLedgers("uid-1", TODAY);
    expect(ledgersTransaction).not.toHaveBeenCalled();
  });

  it("maps stored ledgers to domain ledgers", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: 300 } });
    const [ledger] = await listLedgers("uid-1", TODAY);
    expect([ledger?.id, ledger?.name, ledger?.cashCap]).toEqual([
      "ledger-a",
      "Groceries",
      300,
    ]);
  });

  it("skips malformed records without failing the entire list", async () => {
    storeLedgers({
      "ledger-good": { name: "Groceries", cashCap: 300 },
      "ledger-bad": { invalid: true },
    });
    expect(
      (await listLedgers("uid-1", TODAY)).map((ledger) => ledger.id),
    ).toEqual(["ledger-good"]);
  });

  function storeTransactions(data: Record<string, Record<string, unknown>>) {
    transactionsGet.mockResolvedValue({ exists: () => true, val: () => data });
  }

  function balances(ledger: LedgerSummary | undefined) {
    return [ledger?.cashBalance, ledger?.investmentBalance];
  }

  const deposit = (amount: number) => ({
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-01",
    amount,
    description: "Paycheck",
    createdAt: "2026-01-01T12:00:00.000Z",
    order: "V",
  });

  it("overflows a capped ledger's deposits past the cap into investment", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: 300 } });
    storeTransactions({ "ledger-a": { "tx-a": deposit(500) } });
    const [ledger] = await listLedgers("uid-1", TODAY);
    expect(balances(ledger)).toEqual([300, 200]);
  });

  it("keeps an uncapped ledger's deposits net of expenses in cash", async () => {
    storeLedgers({ "ledger-b": { name: "Rent", cashCap: null } });
    storeTransactions({
      "ledger-b": {
        "tx-a": deposit(800),
        "tx-b": {
          type: BudgetLedgerTransactionType.Expense,
          date: "2026-12-02",
          amount: 150,
          description: "Plumber",
          createdAt: "2026-01-01T12:00:00.000Z",
          order: "V",
        },
      },
    });
    const [ledger] = await listLedgers("uid-1", TODAY);
    expect(balances(ledger)).toEqual([650, 0]);
  });

  it("gives each ledger only its own transactions' balance", async () => {
    storeLedgers({
      "ledger-a": { name: "Groceries", cashCap: null },
      "ledger-b": { name: "Rent", cashCap: null },
    });
    storeTransactions({ "ledger-a": { "tx-a": deposit(500) } });
    const result = await listLedgers("uid-1", TODAY);
    expect(result.map(balances)).toEqual([
      [500, 0],
      [0, 0],
    ]);
  });

  it("leaves a deposit dated after today out of the balance (#1157)", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: null } });
    storeTransactions({
      "ledger-a": {
        "tx-a": deposit(500),
        "tx-b": { ...deposit(200), date: "2027-01-01" },
      },
    });
    const [ledger] = await listLedgers("uid-1", "2026-12-28");
    expect(balances(ledger)).toEqual([500, 0]);
  });

  it("counts a deposit from its date (#1157)", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: null } });
    storeTransactions({
      "ledger-a": {
        "tx-a": deposit(500),
        "tx-b": { ...deposit(200), date: "2027-01-01" },
      },
    });
    const [ledger] = await listLedgers("uid-1", "2027-01-01");
    expect(balances(ledger)).toEqual([700, 0]);
  });

  it("attaches each ledger's latest transaction as lastActivity", async () => {
    storeLedgers({ "ledger-a": { name: "Groceries", cashCap: 300 } });
    transactionsGet.mockResolvedValue({
      exists: () => true,
      val: () => ({
        "ledger-a": {
          "tx-a": {
            type: BudgetLedgerTransactionType.Expense,
            date: "2026-12-03",
            amount: 42,
            description: "Groceries",
            createdAt: "2026-01-01T12:00:00.000Z",
            order: "V",
          },
        },
      }),
    });
    const [ledger] = await listLedgers("uid-1", TODAY);
    expect(ledger?.lastActivity).toEqual({
      date: "2026-12-03",
      amount: -42,
    });
  });
});
