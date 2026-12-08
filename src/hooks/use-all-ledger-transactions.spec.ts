import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

import { useAllLedgerTransactions } from "./use-all-ledger-transactions";

const mockUnsubscribe = vi.fn();
const mockOnValue = vi.fn();

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(() => ({ type: "mock-db" })),
  ref: vi.fn(() => ({ type: "mock-ref" })),
  onValue: (
    ...args: Parameters<typeof mockOnValue>
  ): ReturnType<typeof mockOnValue> => mockOnValue(...args),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function emitSnapshot(value: unknown) {
  mockOnValue.mockImplementation(
    (_ref: unknown, callback: (snap: unknown) => void) => {
      callback({ exists: () => value !== undefined, val: () => value });
      return mockUnsubscribe;
    },
  );
}

const expense = {
  type: BudgetLedgerTransactionType.Expense,
  date: "2026-03-01T00:00:00.000Z",
  amount: 50,
  description: "Coffee",
};

describe("useAllLedgerTransactions", () => {
  it("does not subscribe when uid is empty", () => {
    renderHook(() => useAllLedgerTransactions(""));
    expect(mockOnValue).not.toHaveBeenCalled();
  });

  it("returns an empty array when there are no transactions", async () => {
    emitSnapshot(undefined);
    const { result } = renderHook(() => useAllLedgerTransactions("uid-1"));
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.transactions).toEqual([]);
  });

  it("tags each transaction with the ledger it is stored under", async () => {
    emitSnapshot({
      "ledger-a": { "tx-1": expense },
      "ledger-b": { "tx-2": expense },
    });
    const { result } = renderHook(() => useAllLedgerTransactions("uid-1"));
    await waitFor(() => {
      expect(result.current.transactions).toHaveLength(2);
    });
    expect(
      result.current.transactions.map((tx) => [tx.ledgerId, tx.id]),
    ).toEqual([
      ["ledger-a", "tx-1"],
      ["ledger-b", "tx-2"],
    ]);
  });

  it("skips a malformed transaction instead of failing the whole list", async () => {
    emitSnapshot({ "ledger-a": { "tx-1": expense, broken: { amount: "x" } } });
    const { result } = renderHook(() => useAllLedgerTransactions("uid-1"));
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.transactions.map((tx) => tx.id)).toEqual(["tx-1"]);
  });
});
