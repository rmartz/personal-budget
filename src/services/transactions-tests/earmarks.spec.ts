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
import { assertCanEarmark, checkEarmarkEdit } from "@/services/earmarks";
import { createDeposit, updateTransaction } from "@/services/transactions";

const storedDeposit = {
  type: BudgetLedgerTransactionType.Deposit,
  date: "2026-03-20",
  amount: 500,
  description: "Bonus",
  createdAt: "2026-03-20T12:00:00.000Z",
  order: "V",
};

const newDeposit = { date: "2026-03-20", amount: 500, description: "Bonus" };

beforeEach(() => {
  vi.mocked(get).mockResolvedValue({
    exists: () => true,
    val: () => ({ tx: storedDeposit }),
  } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("createDeposit", () => {
  it("saves a deposit for one goal in its goalId", async () => {
    await createDeposit("uid", "ledger", { ...newDeposit, goalId: "italy" });
    expect(vi.mocked(set).mock.calls[0]?.[1]).toMatchObject({
      type: BudgetLedgerTransactionType.Deposit,
      goalId: "italy",
    });
  });

  it("checks the goal can take a new earmark", async () => {
    await createDeposit("uid", "ledger", { ...newDeposit, goalId: "italy" });
    expect(assertCanEarmark).toHaveBeenCalledWith(
      "uid",
      "ledger",
      "italy",
      "2026-03-20",
    );
  });

  it("saves nothing when the goal can't take it", async () => {
    vi.mocked(assertCanEarmark).mockRejectedValueOnce(new Error("closed"));
    await expect(
      createDeposit("uid", "ledger", { ...newDeposit, goalId: "italy" }),
    ).rejects.toThrow("closed");
    expect(set).not.toHaveBeenCalled();
  });

  it("checks no goal for a deposit for all goals", async () => {
    await createDeposit("uid", "ledger", newDeposit);
    expect(assertCanEarmark).not.toHaveBeenCalled();
  });
});

describe("updateTransaction with an earmark", () => {
  it("writes the newly picked goal", async () => {
    await updateTransaction("uid", "ledger", "tx", {
      ...newDeposit,
      earmarkGoalId: "italy",
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      goalId: "italy",
    });
  });

  it("takes the earmark off with null", async () => {
    await updateTransaction("uid", "ledger", "tx", {
      ...newDeposit,
      earmarkGoalId: null,
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      goalId: null,
    });
  });

  it("leaves goalId alone when no earmark is given", async () => {
    await updateTransaction("uid", "ledger", "tx", newDeposit);
    expect(vi.mocked(update).mock.calls[0]?.[1]).not.toHaveProperty("goalId");
  });

  it("checks a re-dated deposit's earmark even with no new goal", async () => {
    await updateTransaction("uid", "ledger", "tx", {
      ...newDeposit,
      date: "2026-03-10",
    });
    expect(checkEarmarkEdit).toHaveBeenCalledWith(
      "uid",
      "ledger",
      expect.objectContaining({ id: "tx" }),
      undefined,
      "2026-03-10",
    );
  });

  it("checks the edit before writing", async () => {
    vi.mocked(checkEarmarkEdit).mockRejectedValueOnce(new Error("closed"));
    await expect(
      updateTransaction("uid", "ledger", "tx", {
        ...newDeposit,
        earmarkGoalId: "italy",
      }),
    ).rejects.toThrow("closed");
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses naming both a budget and an earmark", async () => {
    await expect(
      updateTransaction("uid", "ledger", "tx", {
        ...newDeposit,
        budgetId: "fuel",
        earmarkGoalId: "italy",
      }),
    ).rejects.toThrow("both a budget and an earmark");
  });
});
