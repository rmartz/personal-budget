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
  updateLedger,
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
    expect(await getLedgerBalance("uid-1", "missing")).toBeUndefined();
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
    expect(await getLedgerBalance("uid-1", "ledger-a")).toEqual({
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

describe("updateLedger", () => {
  function storeLedger(data: Record<string, unknown>) {
    get.mockResolvedValue({ exists: () => true, val: () => data });
  }

  it("writes only the provided fields", async () => {
    await updateLedger("uid-1", "ledger-a", { name: "New" });
    expect(child).toHaveBeenCalledWith("budgetLedgers/ledger-a");
    expect(update).toHaveBeenCalledWith({ name: "New" });
  });

  // The starting balance's lock (#849) covers only that deposit: the ledger
  // itself stays editable once its creation month has closed.
  describe("after the month its starting balance is dated in has closed", () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: new Date("2027-02-15T12:00:00.000Z") });
      storeLedger({ name: "Travel" });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("still renames the ledger", async () => {
      await updateLedger("uid-1", "ledger-a", { name: "Trips" });
      expect(update).toHaveBeenCalledWith({ name: "Trips" });
    });

    it("still changes its cash cap", async () => {
      await updateLedger("uid-1", "ledger-a", {
        cashCap: 500,
        changedOn: "2027-02-15",
      });
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ cashCap: 500 }),
      );
    });
  });

  it("records the replaced cap under the day of the change", async () => {
    storeLedger({ name: "Savings", cashCap: 200 });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 500,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 500,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("refuses to change the cap of a ledger it can't read", async () => {
    storeLedger({ name: 7, cashCap: 200 });
    await expect(
      updateLedger("uid-1", "ledger-a", {
        cashCap: 500,
        changedOn: "2026-03-05",
      }),
    ).rejects.toThrow("can't be read");
    expect(update).not.toHaveBeenCalled();
  });

  it("records a removed cap's predecessor and clears the cap with null", async () => {
    storeLedger({ name: "Savings", cashCap: 200 });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: null,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: null,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("records an added cap's predecessor as no cap", async () => {
    storeLedger({ name: "Savings" });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 500,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 500,
      "priorSettings/2026-03-05": { cashCap: false },
    });
  });

  it("records nothing when the cap is unchanged", async () => {
    storeLedger({ name: "Savings", cashCap: 200 });
    await updateLedger("uid-1", "ledger-a", {
      name: "Renamed",
      cashCap: 200,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({ name: "Renamed", cashCap: 200 });
  });

  it("keeps the cap from before the day's first change", async () => {
    storeLedger({
      name: "Savings",
      cashCap: 500,
      priorSettings: { "2026-03-05": { cashCap: 200 } },
    });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 800,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 800,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("records a change dated before a recorded one under that change", async () => {
    storeLedger({
      name: "Savings",
      cashCap: 500,
      priorSettings: { "2026-03-05": { cashCap: 200 } },
    });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 800,
      changedOn: "2026-03-04",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 800,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("refuses a cap change without the day it is made", async () => {
    await expect(
      updateLedger("uid-1", "ledger-a", { cashCap: 500 }),
    ).rejects.toThrow("changedOn");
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
