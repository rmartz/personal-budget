import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn((_db: unknown, path: string) => path),
  get: vi.fn(),
  set: vi.fn(),
  push: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { get, remove, update } from "firebase/database";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { deleteTransaction, updateTransaction } from "@/services/transactions";

const LEDGER_PATH = "users/uid-1/budgetLedgerTransactions/ledger-1";

function storedStartingBalance(date: string) {
  return {
    type: BudgetLedgerTransactionType.Deposit,
    date,
    amount: 1500,
    description: "Starting balance",
    createdAt: "2027-01-02T12:00:00.000Z",
    order: "V",
    kind: "startingBalance",
    investedAmount: 1000,
  };
}

/** Serves the stored starting balance, and whether its month is closed. */
function mockStored(date: string, monthClosed = false) {
  const record = storedStartingBalance(date);
  vi.mocked(get).mockImplementation((path) => {
    const at = path as unknown as string;
    const value: unknown =
      at === LEDGER_PATH
        ? { "tx-1": record }
        : at === `${LEDGER_PATH}/tx-1`
          ? record
          : at.endsWith("/closed") && monthClosed
            ? true
            : undefined;
    return Promise.resolve({
      exists: () => value !== undefined,
      val: () => value,
    } as never);
  });
}

function edit(date: string) {
  return updateTransaction("uid-1", "ledger-1", "tx-1", {
    date,
    amount: 1600,
    description: "Starting balance",
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-15T12:00:00.000Z") });
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("a starting balance in its own month", () => {
  it("can be edited", async () => {
    mockStored("2027-01-02");
    await edit("2027-01-02");
    expect(update).toHaveBeenCalled();
  });

  it("can be deleted", async () => {
    mockStored("2027-01-02");
    await deleteTransaction("uid-1", "ledger-1", "tx-1");
    expect(remove).toHaveBeenCalled();
  });

  it("can't be re-dated into another month", async () => {
    mockStored("2027-01-02");
    await expect(edit("2026-12-15")).rejects.toThrow("its own month");
    expect(update).not.toHaveBeenCalled();
  });
});

describe("a starting balance whose month has closed", () => {
  it("can't be edited", async () => {
    mockStored("2026-12-10");
    await expect(edit("2026-12-10")).rejects.toThrow("starting balance");
    expect(update).not.toHaveBeenCalled();
  });

  it("can't be deleted", async () => {
    mockStored("2026-12-10");
    await expect(
      deleteTransaction("uid-1", "ledger-1", "tx-1"),
    ).rejects.toThrow("starting balance");
    expect(remove).not.toHaveBeenCalled();
  });

  it("can't be deleted once the server has closed its month", async () => {
    mockStored("2027-01-02", true);
    await expect(
      deleteTransaction("uid-1", "ledger-1", "tx-1"),
    ).rejects.toThrow("starting balance");
    expect(remove).not.toHaveBeenCalled();
  });
});
