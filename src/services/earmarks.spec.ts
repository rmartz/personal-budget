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

function stored(records: Record<string, Record<string, unknown>>) {
  vi.mocked(get).mockResolvedValue({
    exists: () => Object.keys(records).length > 0,
    val: () => records,
  } as never);
}

const italy = {
  name: "Italy",
  targetAmount: 3000,
  priority: 1,
  kind: "multi",
  createdAt: "2026-03-01",
};

/** The record a bike goal left behind when it moved out on Mar 15. */
const bikeLeftBehind = {
  name: "Bike",
  targetAmount: 800,
  priority: 2,
  kind: "multi",
  createdAt: "2026-03-01",
  closedAt: "2026-03-15",
  deletedAt: "2026-03-15",
  movedGoalId: "bike",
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
  stored({ italy, "bike-left": bikeLeftBehind });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("assertCanEarmark", () => {
  it("allows an open goal after the ledger's latest move out", async () => {
    await expect(
      assertCanEarmark("uid", "ledger", "italy", "2026-03-16"),
    ).resolves.toBeUndefined();
  });

  it("refuses a deposit dated on the ledger's latest move out", async () => {
    await expect(
      assertCanEarmark("uid", "ledger", "italy", "2026-03-15"),
    ).rejects.toThrow("keeps what it is for");
  });

  it("refuses a goal that isn't in the ledger", async () => {
    stored({});
    await expect(
      assertCanEarmark("uid", "ledger", "italy", "2026-03-20"),
    ).rejects.toThrow("not open in this ledger");
  });

  it("refuses a closed goal", async () => {
    stored({ italy: { ...italy, closedAt: "2026-03-15" } });
    await expect(
      assertCanEarmark("uid", "ledger", "italy", "2026-03-20"),
    ).rejects.toThrow("not open in this ledger");
  });

  it("refuses a moved goal's left-behind record", async () => {
    await expect(
      assertCanEarmark("uid", "ledger", "bike-left", "2026-03-20"),
    ).rejects.toThrow("not open in this ledger");
  });

  it("refuses when a goal record can't be read", async () => {
    stored({ italy, broken: { name: 7 } });
    await expect(
      assertCanEarmark("uid", "ledger", "italy", "2026-03-20"),
    ).rejects.toThrow("couldn't be read");
  });

  it("refuses a budget", async () => {
    stored({ italy: { ...italy, refills: true } });
    await expect(
      assertCanEarmark("uid", "ledger", "italy", "2026-03-20"),
    ).rejects.toThrow("not open in this ledger");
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
        "2026-03-20",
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
        "2026-03-20",
      ),
    ).rejects.toThrow("can't be earmarked");
  });

  it("reads nothing when the earmark and date stay", async () => {
    await checkEarmarkEdit(
      "uid",
      "ledger",
      deposit({ date: "2026-03-10", goalId: "bike-left" }),
      undefined,
      "2026-03-10",
    );
    expect(get).not.toHaveBeenCalled();
  });

  it("keeps a deposit's own goal once closed, re-dated after the move", async () => {
    stored({ italy: { ...italy, closedAt: "2026-03-18" } });
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ goalId: "italy" }),
        undefined,
        "2026-03-25",
      ),
    ).resolves.toBeUndefined();
  });

  it("takes an earmark off after the latest move out", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ goalId: "italy" }),
        null,
        "2026-03-20",
      ),
    ).resolves.toBeUndefined();
  });

  it("refuses a newly picked goal that has closed", async () => {
    stored({ italy: { ...italy, closedAt: "2026-03-18" } });
    await expect(
      checkEarmarkEdit("uid", "ledger", deposit(), "italy", "2026-03-20"),
    ).rejects.toThrow("not open in this ledger");
  });

  it("refuses earmarking a deposit dated on or before the latest move out", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ date: "2026-03-10" }),
        "italy",
        "2026-03-10",
      ),
    ).rejects.toThrow("keeps what it is for");
  });

  it("refuses taking off a settled earmark", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ date: "2026-03-10", goalId: "bike-left" }),
        null,
        "2026-03-10",
      ),
    ).rejects.toThrow("keeps what it is for");
  });

  it("refuses changing the goal while moving the deposit out of the span", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ date: "2026-03-10" }),
        "italy",
        "2026-03-20",
      ),
    ).rejects.toThrow("keeps what it is for");
  });

  it("refuses re-dating an earmarked deposit into the span", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ goalId: "italy" }),
        undefined,
        "2026-03-15",
      ),
    ).rejects.toThrow("keeps what it is for");
  });

  it("refuses re-dating a settled earmark out of the span", async () => {
    await expect(
      checkEarmarkEdit(
        "uid",
        "ledger",
        deposit({ date: "2026-03-10", goalId: "bike-left" }),
        undefined,
        "2026-03-20",
      ),
    ).rejects.toThrow("keeps what it is for");
  });

  it("refuses an earmark change when a goal record can't be read", async () => {
    stored({ italy, broken: { name: 7 } });
    await expect(
      checkEarmarkEdit("uid", "ledger", deposit(), "italy", "2026-03-20"),
    ).rejects.toThrow("couldn't be read");
  });

  it("re-dates a deposit for all goals into the span without a read", async () => {
    await checkEarmarkEdit("uid", "ledger", deposit(), undefined, "2026-03-10");
    expect(get).not.toHaveBeenCalled();
  });
});
