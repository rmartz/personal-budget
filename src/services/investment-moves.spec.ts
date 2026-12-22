import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  child: vi.fn((_parent: unknown, path: string) => ({ path })),
  push: vi.fn(),
  set: vi.fn(),
  update: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/services/transactions", () => ({
  getTransactions: vi.fn(),
  transactionsRef: vi.fn(() => ({ path: "transactions" })),
}));

import { update } from "firebase/database";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { updateInvestmentMove } from "@/services/investment-moves";
import { getTransactions } from "@/services/transactions";

function makeMove(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount: 0,
    createdAt: new Date("2026-12-01T12:00:00Z"),
    date: "2026-12-10",
    description: "Moved to investments",
    id: "move-1",
    investedChange: 500,
    kind: "investmentMove",
    ledgerId: "ledger-1",
    order: "V",
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}

interface UpdatedFields {
  date?: string;
  description?: string;
  investedChange?: number;
  order?: string;
}

function updatedFields(): UpdatedFields {
  const call = vi.mocked(update).mock.calls[0];
  if (call === undefined) throw new Error("update was not called");
  return call[1];
}

describe("updateInvestmentMove", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the place of a move that stays on its day", async () => {
    vi.mocked(getTransactions).mockResolvedValue([makeMove()]);
    await updateInvestmentMove("uid", "ledger-1", "move-1", {
      amount: 500,
      date: "2026-12-10",
      description: "Moved to investments",
      direction: "toInvestments",
    });
    expect(updatedFields().order).toBeUndefined();
  });

  it("saves a new amount and direction as the signed invested change", async () => {
    vi.mocked(getTransactions).mockResolvedValue([makeMove()]);
    await updateInvestmentMove("uid", "ledger-1", "move-1", {
      amount: 1250,
      date: "2026-12-10",
      description: "Back to cash",
      direction: "toCash",
    });
    expect(updatedFields()).toEqual({
      date: "2026-12-10",
      description: "Back to cash",
      investedChange: -1250,
    });
  });

  it("gives a move taken to another day a place at the end of that day", async () => {
    vi.mocked(getTransactions).mockResolvedValue([
      makeMove(),
      makeMove({ date: "2026-12-12", id: "move-2", order: "k" }),
    ]);
    await updateInvestmentMove("uid", "ledger-1", "move-1", {
      amount: 500,
      date: "2026-12-12",
      description: "Moved to investments",
      direction: "toInvestments",
    });
    expect(updatedFields().order! > "k").toBe(true);
  });

  it("accepts more than is available: it only warns", async () => {
    vi.mocked(getTransactions).mockResolvedValue([makeMove()]);
    await updateInvestmentMove("uid", "ledger-1", "move-1", {
      amount: 1_000_000,
      date: "2026-12-10",
      description: "Moved to investments",
      direction: "toInvestments",
    });
    expect(updatedFields().investedChange).toBe(1_000_000);
  });

  it("refuses an amount that isn't positive", async () => {
    vi.mocked(getTransactions).mockResolvedValue([makeMove()]);
    await expect(
      updateInvestmentMove("uid", "ledger-1", "move-1", {
        amount: 0,
        date: "2026-12-10",
        description: "Moved to investments",
        direction: "toInvestments",
      }),
    ).rejects.toThrow("notPositive");
  });

  it("refuses to edit a transaction that is no move", async () => {
    vi.mocked(getTransactions).mockResolvedValue([
      makeMove({ amount: 40, investedChange: undefined, kind: undefined }),
    ]);
    await expect(
      updateInvestmentMove("uid", "ledger-1", "move-1", {
        amount: 500,
        date: "2026-12-10",
        description: "Moved to investments",
        direction: "toInvestments",
      }),
    ).rejects.toThrow("not found");
  });
});
