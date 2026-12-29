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

vi.mock("@/services/budget-spending", () => ({
  assertCanSpendFromBudget: vi.fn(),
  getStoredBudget: vi.fn(() => ({ id: "phone" })),
}));

import { get, update } from "firebase/database";

import { updateTransaction } from "@/services/transactions";

// A varying Bill's payment, written ahead by `writeDueBills` (#1291).
const storedPayment = {
  type: "expense",
  date: "2027-01-15",
  amount: 60,
  description: "Phone",
  createdAt: "2026-12-28T12:00:00.000Z",
  order: "V",
  goalId: "phone",
  billDueOn: "2027-01-15",
  estimated: true,
};

const edit = { date: "2027-01-15", amount: 60, description: "Phone" };

beforeEach(() => {
  vi.mocked(get).mockResolvedValue({
    exists: () => true,
    val: () => ({ "phone_2027-01-15": storedPayment }),
  } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("updateTransaction on a Bill's payment (#1291)", () => {
  it("clears the estimate when the amount changes", async () => {
    await updateTransaction("uid", "ledger", "phone_2027-01-15", {
      ...edit,
      amount: 64.12,
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
      amount: 64.12,
      estimated: null,
    });
  });

  it("keeps the estimate when only the notes change", async () => {
    await updateTransaction("uid", "ledger", "phone_2027-01-15", {
      ...edit,
      notes: "Autopay",
    });
    expect(vi.mocked(update).mock.calls[0]?.[1]).not.toHaveProperty(
      "estimated",
    );
  });

  it("refuses to take it off its Bill", async () => {
    await expect(
      updateTransaction("uid", "ledger", "phone_2027-01-15", {
        ...edit,
        budgetId: null,
      }),
    ).rejects.toThrow("stays on its Bill");
    expect(update).not.toHaveBeenCalled();
  });
});
