import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  createLedger,
  deleteLedger,
  getLedger,
  getLedgerBalance,
} from "@/server/data/ledgers";
import { collectUnreadableRecords } from "@/server/unreadable-records-scope";

const child = vi.fn();
const get = vi.fn();
const set = vi.fn();
const update = vi.fn();
const push = vi.fn();
const ref = vi.fn();

const refObject = { child, get, set, update, push };

beforeEach(() => {
  child.mockReturnValue(refObject);
  ref.mockReturnValue(refObject);
  push.mockReturnValue({ key: "generated-id" });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("getLedger", () => {
  it("returns undefined for a record that can't be read", async () => {
    get.mockResolvedValue({ exists: () => true, val: () => ({ bad: true }) });
    expect(await getLedger("uid-1", "ledger-a")).toBeUndefined();
  });

  it("names a record that can't be read in the request", async () => {
    get.mockResolvedValue({ exists: () => true, val: () => ({ bad: true }) });
    const { keys } = await collectUnreadableRecords("uid-1", () =>
      getLedger("uid-1", "ledger-a"),
    );
    expect([...keys]).toEqual(["ledger-a"]);
  });

  it("returns undefined when the ledger does not exist", async () => {
    get.mockResolvedValue({ exists: () => false });
    expect(await getLedger("uid-1", "missing")).toBeUndefined();
  });

  it("maps the stored ledger when it exists", async () => {
    get.mockResolvedValue({
      exists: () => true,
      val: () => ({ name: "Rent", cashCap: null }),
    });
    expect(await getLedger("uid-1", "ledger-a")).toEqual({
      id: "ledger-a",
      name: "Rent",
      cashCap: undefined,
    });
  });
});

describe("getLedgerBalance", () => {
  it("returns undefined when the ledger does not exist", async () => {
    get.mockResolvedValue({ exists: () => false });
    expect(
      await getLedgerBalance("uid-1", "missing", "2026-12-22"),
    ).toBeUndefined();
  });

  it("splits deposits across cash and investment using the cash cap", async () => {
    get
      .mockResolvedValueOnce({
        exists: () => true,
        val: () => ({ name: "Savings", cashCap: 300 }),
      })
      .mockResolvedValueOnce({
        exists: () => true,
        val: () => ({
          "tx-a": {
            type: BudgetLedgerTransactionType.Deposit,
            date: "2026-01-15",
            amount: 500,
            description: "Paycheck",
            createdAt: "2026-01-01T12:00:00.000Z",
            order: "V",
          },
        }),
      });
    expect(await getLedgerBalance("uid-1", "ledger-a", "2026-12-22")).toEqual({
      id: "ledger-a",
      name: "Savings",
      cashCap: 300,
      cashBalance: 300,
      investmentBalance: 200,
    });
  });
});

describe("createLedger", () => {
  it("writes the converted ledger under the user's subtree", async () => {
    await createLedger("uid-1", { name: "Rent", cashCap: 100 });
    expect(ref).toHaveBeenCalledWith("users/uid-1");
    expect(update).toHaveBeenCalledWith({
      "budgetLedgers/generated-id": { name: "Rent", cashCap: 100 },
    });
  });

  it("adds the ledger at a new push key when given none", async () => {
    await createLedger("uid-1", { name: "Rent" });
    expect(Object.keys(update.mock.calls[0]?.[0] ?? {})).toEqual([
      "budgetLedgers/generated-id",
    ]);
  });

  it("adds the ledger at the key it is given", async () => {
    await createLedger("uid-1", { name: "Rent" }, "client-key");
    expect(Object.keys(update.mock.calls[0]?.[0] ?? {})).toEqual([
      "budgetLedgers/client-key",
    ]);
  });

  it("writes its starting balance with it, keyed by the ledger", async () => {
    await createLedger(
      "uid-1",
      {
        name: "Rent",
        startingCash: 250,
        startingInvested: 1000,
        startedOn: "2026-12-21",
      },
      "client-key",
    );
    expect(
      update.mock.calls[0]?.[0][
        "budgetLedgerTransactions/client-key/client-key"
      ],
    ).toMatchObject({
      amount: 1250,
      date: "2026-12-21",
      investedAmount: 1000,
      kind: "startingBalance",
      type: BudgetLedgerTransactionType.Deposit,
    });
  });

  it("makes no push key when given one", async () => {
    await createLedger("uid-1", { name: "Rent" }, "client-key");
    expect(push).not.toHaveBeenCalled();
  });

  it("returns the created ledger with the generated id", async () => {
    const result = await createLedger("uid-1", { name: "Rent" });
    expect(result).toEqual({
      id: "generated-id",
      name: "Rent",
      cashCap: undefined,
    });
  });
});

describe("deleteLedger", () => {
  it("fans out the delete across the ledger's related paths", async () => {
    await deleteLedger("uid-1", "ledger-a");
    expect(update).toHaveBeenCalledWith({
      "budgetLedgers/ledger-a": null,
      "budgetLedgerTransactions/ledger-a": null,
      "budgetLedgerSavingsGoals/ledger-a": null,
    });
  });
});
