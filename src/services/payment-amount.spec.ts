import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { updatePaymentAmount } from "@/services/payment-amount";
import { getTransactions, updateTransaction } from "@/services/transactions";

vi.mock("@/services/transactions", () => ({
  getTransactions: vi.fn(),
  updateTransaction: vi.fn(),
}));

const stored: BudgetLedgerTransaction = {
  amount: 120,
  billDueOn: "2027-01-20",
  createdAt: new Date("2027-01-01T00:00:00.000Z"),
  date: "2027-01-22",
  description: "Electric, moved",
  goalId: "electric",
  id: "electric_2027-01-20",
  ledgerId: "home",
  order: "a0",
  type: BudgetLedgerTransactionType.Expense,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getTransactions).mockResolvedValue([stored]);
});

describe("updatePaymentAmount", () => {
  it("keeps the day and description the payment has now", async () => {
    expect(await updatePaymentAmount("uid-1", "home", stored.id, 131.5)).toBe(
      true,
    );
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      stored.id,
      {
        amount: 131.5,
        date: "2027-01-22",
        description: "Electric, moved",
        isActualAmount: true,
      },
    );
  });

  it("saves nothing for a payment that has gone", async () => {
    expect(await updatePaymentAmount("uid-1", "home", "gone", 131.5)).toBe(
      false,
    );
    expect(updateTransaction).not.toHaveBeenCalled();
  });
});
