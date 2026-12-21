import { afterEach, describe, expect, it, vi } from "vitest";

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

/** Serves the stored starting balance. */
function mockStored(date: string) {
  const record = storedStartingBalance(date);
  vi.mocked(get).mockImplementation((path) => {
    const at = path as unknown as string;
    const value: unknown =
      at === LEDGER_PATH
        ? { "tx-1": record }
        : at === `${LEDGER_PATH}/tx-1`
          ? record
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

afterEach(() => {
  vi.clearAllMocks();
});

// A starting balance changes only through Edit ledger (#849), in any month.
describe("a starting balance as a transaction", () => {
  it("can't be edited", async () => {
    mockStored("2027-01-02");
    await expect(edit("2027-01-02")).rejects.toThrow("Edit ledger");
    expect(update).not.toHaveBeenCalled();
  });

  it("can't be deleted", async () => {
    mockStored("2027-01-02");
    await expect(
      deleteTransaction("uid-1", "ledger-1", "tx-1"),
    ).rejects.toThrow("Edit ledger");
    expect(remove).not.toHaveBeenCalled();
  });
});
