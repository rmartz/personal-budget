import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { get } from "firebase/database";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { assertCanEarmark, checkEarmarkEdit } from "@/services/earmarks";

function stored(record: Record<string, unknown> | undefined) {
  vi.mocked(get).mockResolvedValue({
    exists: () => record !== undefined,
    val: () => record,
  } as never);
}

const goal = {
  name: "Italy",
  targetAmount: 3000,
  priority: 1,
  kind: "multi",
  createdAt: "2026-03-01",
};

function deposit(
  fields: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx",
    ledgerId: "ledger",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-03-20",
    amount: 500,
    description: "Bonus",
    createdAt: new Date("2026-03-20T12:00:00.000Z"),
    order: "V",
    ...fields,
  };
}

beforeEach(() => {
  stored(goal);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("assertCanEarmark", () => {
  it("allows an open goal in the ledger", async () => {
    await expect(
      assertCanEarmark("uid", "ledger", "italy"),
    ).resolves.toBeUndefined();
  });

  it("refuses a goal that isn't in the ledger", async () => {
    stored(undefined);
    await expect(assertCanEarmark("uid", "ledger", "italy")).rejects.toThrow(
      "not open in this ledger",
    );
  });

  it("refuses a closed goal", async () => {
    stored({ ...goal, closedAt: "2026-03-15" });
    await expect(assertCanEarmark("uid", "ledger", "italy")).rejects.toThrow(
      "not open in this ledger",
    );
  });

  it("refuses a deleted goal", async () => {
    stored({ ...goal, deletedAt: "2026-03-15", closedAt: "2026-03-15" });
    await expect(assertCanEarmark("uid", "ledger", "italy")).rejects.toThrow(
      "not open in this ledger",
    );
  });

  it("refuses a budget", async () => {
    stored({ ...goal, refills: true });
    await expect(assertCanEarmark("uid", "ledger", "italy")).rejects.toThrow(
      "not open in this ledger",
    );
  });
});

describe("checkEarmarkEdit", () => {
  it("refuses an earmark on an expense", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ type: BudgetLedgerTransactionType.Expense }),
        "italy",
      ),
    ).rejects.toThrow("can't be earmarked");
  });

  it("refuses an earmark on a goal transfer's deposit half", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ transferId: "move-1", goalId: "italy" }),
        null,
      ),
    ).rejects.toThrow("can't be earmarked");
  });

  it("takes an earmark off without reading the goal", async () => {
    await checkEarmarkEdit("uid", "ledger", deposit({ goalId: "italy" }), null);
    expect(get).not.toHaveBeenCalled();
  });

  it("keeps a deposit's own goal even once closed", async () => {
    stored({ ...goal, closedAt: "2026-03-25" });
    await expect(
      checkEarmarkEdit("uid", "ledger", deposit({ goalId: "italy" }), "italy"),
    ).resolves.toBeUndefined();
  });

  it("refuses a newly picked goal that has closed", async () => {
    stored({ ...goal, closedAt: "2026-03-25" });
    await expect(
      checkEarmarkEdit("uid", "ledger", deposit(), "italy"),
    ).rejects.toThrow("not open in this ledger");
  });
});
