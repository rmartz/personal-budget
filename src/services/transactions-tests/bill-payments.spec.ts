import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  push: vi.fn(() => ({ key: "new-tx" })),
  remove: vi.fn(),
  runTransaction: vi.fn(),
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

import { get, runTransaction, update } from "firebase/database";

import {
  deleteTransaction,
  type TransactionEdit,
  updateTransaction,
} from "@/services/transactions";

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

// The varying Bill the payment belongs to.
const storedBill = {
  bill: { nextDueOn: "2027-02-01" },
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  createdAt: "2026-12-28",
  name: "Phone",
  periodAmount: 60,
  priority: 1,
  purchases: {},
  refills: true,
};

interface Written {
  budgetLedgerSavingsGoals: { ledger: Record<string, object> };
  budgetLedgerTransactions: { ledger: Record<string, object> };
}

/** Saves the payment with these changes: what its one transaction writes. */
async function saveInTransaction(
  changes: Partial<TransactionEdit>,
  bill = storedBill,
): Promise<Written> {
  let written: unknown;
  vi.mocked(runTransaction).mockImplementation((_ref, apply) => {
    written = apply({
      budgetLedgerSavingsGoals: { ledger: { phone: bill } },
      budgetLedgerTransactions: {
        ledger: { "phone_2027-01-15": storedPayment },
      },
    });
    return Promise.resolve({ committed: true } as never);
  });
  await updateTransaction("uid", "ledger", "phone_2027-01-15", {
    ...edit,
    ...changes,
  });
  return written as Written;
}

const editAmount = () => saveInTransaction({ amount: 64.12 });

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
  it("saves a new amount", async () => {
    const written = await editAmount();
    expect(written.budgetLedgerTransactions.ledger).toMatchObject({
      "phone_2027-01-15": { amount: 64.12 },
    });
  });

  it("clears the estimate when the amount changes", async () => {
    const written = await editAmount();
    expect(
      written.budgetLedgerTransactions.ledger["phone_2027-01-15"],
    ).not.toHaveProperty("estimated");
  });

  it("makes the new amount the varying Bill's in the same write", async () => {
    const written = await editAmount();
    expect(written.budgetLedgerSavingsGoals.ledger).toMatchObject({
      phone: { periodAmount: 64.12 },
    });
  });

  // The stored amount is one entered on Reconcile after the edit began.
  it("keeps the amount stored now when the edit left it as shown (#1337)", async () => {
    await updateTransaction("uid", "ledger", "phone_2027-01-15", {
      ...edit,
      amount: storedPayment.amount - 10,
      notes: "Autopay",
      shownAmount: storedPayment.amount - 10,
    });
    expect(runTransaction).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledExactlyOnceWith(
      undefined,
      expect.objectContaining({
        amount: storedPayment.amount,
        notes: "Autopay",
      }),
    );
  });

  // Another day goes through the Bill's transaction (#1404).
  it("stays an estimate at an amount the user wasn't shown", async () => {
    const amount = storedPayment.amount - 10;
    const written = await saveInTransaction({
      amount,
      date: "2026-12-01",
      shownAmount: amount,
    });
    expect(
      written.budgetLedgerTransactions.ledger["phone_2027-01-15"],
    ).toMatchObject({
      amount: storedPayment.amount,
      date: "2026-12-01",
      estimated: true,
    });
  });

  it("saves the shown amount when it is confirmed as the actual one", async () => {
    const amount = storedPayment.amount - 10;
    const written = await saveInTransaction({
      amount,
      isActualAmount: true,
      shownAmount: amount,
    });
    expect(written.budgetLedgerTransactions.ledger).toMatchObject({
      "phone_2027-01-15": { amount },
    });
  });

  describe("its estimate mark on a save at the same amount", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    // A note on a future payment confirms nothing.
    it("stays before the payment posts", async () => {
      vi.useFakeTimers({ now: new Date("2026-12-28T12:00:00") });
      await updateTransaction("uid", "ledger", "phone_2027-01-15", {
        ...edit,
        notes: "Autopay",
      });
      expect(vi.mocked(update).mock.calls[0]?.[1]).not.toHaveProperty(
        "estimated",
      );
    });

    // The user can say what a payment cost before its day (#1375).
    it("clears before the payment posts when the amount is the actual one", async () => {
      vi.useFakeTimers({ now: new Date("2026-12-28T12:00:00") });
      const written = await saveInTransaction({ isActualAmount: true });
      expect(
        written.budgetLedgerTransactions.ledger["phone_2027-01-15"],
      ).not.toHaveProperty("estimated");
    });

    // A plain update would abort another payment's save still in flight.
    it("clears without a plain update when the amount is the actual one", async () => {
      await saveInTransaction({ isActualAmount: true });
      expect(update).not.toHaveBeenCalled();
    });

    // The Bill's amount may have changed since the payment was written.
    it("leaves the Bill at its own amount when the amount is the actual one", async () => {
      const written = await saveInTransaction(
        { isActualAmount: true },
        { ...storedBill, periodAmount: 65 },
      );
      expect(written.budgetLedgerSavingsGoals.ledger).toMatchObject({
        phone: { periodAmount: 65 },
      });
    });

    // A future payment moved to a day already gone is confirmed there.
    it("clears when the save moves it to a posted day", async () => {
      vi.useFakeTimers({ now: new Date("2026-12-28T12:00:00") });
      const written = await saveInTransaction({ date: "2026-12-20" });
      expect(
        written.budgetLedgerTransactions.ledger["phone_2027-01-15"],
      ).not.toHaveProperty("estimated");
    });

    // Saving a posted payment at its estimate confirms that amount.
    it("clears once the payment has posted", async () => {
      vi.useFakeTimers({ now: new Date("2027-01-20T12:00:00") });
      await updateTransaction("uid", "ledger", "phone_2027-01-15", {
        ...edit,
        notes: "Autopay",
      });
      expect(vi.mocked(update).mock.calls[0]?.[1]).toMatchObject({
        estimated: null,
      });
    });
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

describe("deleteTransaction on a Bill's payment (#1404)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("records the skip on its Bill in the same write", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-28T12:00:00") });
    vi.mocked(get).mockResolvedValue({
      exists: () => true,
      val: () => storedPayment,
    } as never);
    let written: unknown;
    vi.mocked(runTransaction).mockImplementation((_ref, apply) => {
      written = apply({
        budgetLedgerSavingsGoals: { ledger: { phone: storedBill } },
        budgetLedgerTransactions: {
          ledger: { "phone_2027-01-15": storedPayment },
        },
      });
      return Promise.resolve({ committed: true } as never);
    });
    await deleteTransaction("uid", "ledger", "phone_2027-01-15");
    expect(written).toMatchObject({
      budgetLedgerSavingsGoals: {
        ledger: {
          phone: {
            paymentChanges: {
              "2027-01-15": { "2026-12-28": { amount: 60, skipped: {} } },
            },
          },
        },
      },
    });
    expect(written).not.toHaveProperty([
      "budgetLedgerTransactions",
      "ledger",
      "phone_2027-01-15",
    ]);
  });
});
