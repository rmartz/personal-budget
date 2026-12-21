import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  push: vi.fn(() => ({ key: "new-tx" })),
  remove: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

vi.mock("@/services/earmarks", () => ({
  assertCanEarmark: vi.fn(),
  checkEarmarkEdit: vi.fn(),
}));

import { get, set, update } from "firebase/database";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  createDeposit,
  createTransaction,
  updateTransaction,
} from "@/services/transactions";

const storedDeposit = {
  type: BudgetLedgerTransactionType.Deposit,
  date: "2026-03-20",
  amount: 500,
  description: "Bonus",
  createdAt: "2026-03-20T12:00:00.000Z",
  order: "V",
};

const newDeposit = { date: "2026-03-20", amount: 500, description: "Bonus" };

function storeTransaction(record: Record<string, unknown>) {
  vi.mocked(get).mockResolvedValue({
    exists: () => true,
    val: () => ({ tx: record }),
  } as never);
}

beforeEach(() => {
  storeTransaction(storedDeposit);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("createDeposit with a one-off mark", () => {
  it("saves the mark", async () => {
    await createDeposit("uid", "ledger", { ...newDeposit, oneOff: true });
    expect(vi.mocked(set).mock.calls[0]?.[1]).toMatchObject({ oneOff: true });
  });

  it("refuses it on an earmarked deposit", async () => {
    await expect(
      createDeposit("uid", "ledger", {
        ...newDeposit,
        goalId: "italy",
        oneOff: true,
      }),
    ).rejects.toThrow("earmarked");
    expect(set).not.toHaveBeenCalled();
  });

  it("refuses it on an expense", async () => {
    await expect(
      createTransaction("uid", "ledger", {
        ...newDeposit,
        type: BudgetLedgerTransactionType.Expense,
        oneOff: true,
      }),
    ).rejects.toThrow("Only a deposit");
    expect(set).not.toHaveBeenCalled();
  });
});

describe("updateTransaction with a one-off mark", () => {
  it("writes the mark", async () => {
    await updateTransaction("uid", "ledger", "tx", {
      ...newDeposit,
      oneOff: true,
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      oneOff: true,
    });
  });

  it("clears the mark with null", async () => {
    storeTransaction({ ...storedDeposit, oneOff: true });
    await updateTransaction("uid", "ledger", "tx", {
      ...newDeposit,
      oneOff: null,
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      oneOff: null,
    });
  });

  it("leaves the mark alone when none is given", async () => {
    await updateTransaction("uid", "ledger", "tx", newDeposit);
    expect(vi.mocked(update).mock.calls[0]?.[1]).not.toHaveProperty("oneOff");
  });

  it("refuses it on an expense", async () => {
    storeTransaction({
      ...storedDeposit,
      type: BudgetLedgerTransactionType.Expense,
    });
    await expect(
      updateTransaction("uid", "ledger", "tx", { ...newDeposit, oneOff: true }),
    ).rejects.toThrow("Only a deposit");
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses it together with an earmark", async () => {
    await expect(
      updateTransaction("uid", "ledger", "tx", {
        ...newDeposit,
        earmarkGoalId: "italy",
        oneOff: true,
      }),
    ).rejects.toThrow("earmarked");
    expect(update).not.toHaveBeenCalled();
  });
});
