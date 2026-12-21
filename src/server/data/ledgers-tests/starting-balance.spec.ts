import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { StartingBalanceClosedError } from "@/server/data/ledger-starting-balance";
import { updateLedger } from "@/server/data/ledger-update";

const LEDGER = "users/uid-1/budgetLedgers/ledger-a";
const TRANSACTIONS = "users/uid-1/budgetLedgerTransactions/ledger-a";

/** What is stored, by full path; a ref reads the value at its path. */
let stored: Record<string, unknown>;
const update = vi.fn();

function refAt(path: string): unknown {
  return {
    child: (sub: string) => refAt(`${path}/${sub}`),
    get: () => {
      const value = stored[path];
      return Promise.resolve({
        exists: () => value !== undefined,
        val: () => value,
      });
    },
    update: (values: unknown) => {
      update(path, values);
      return Promise.resolve();
    },
  };
}

const startingBalance = {
  type: "deposit",
  date: "2027-01-03",
  amount: 1500,
  description: "Starting balance",
  createdAt: "2027-01-03T12:00:00.000Z",
  order: "V",
  kind: "startingBalance",
  investedAmount: 1000,
};

function setStarting(startingCash: number, startingInvested: number) {
  return updateLedger("uid-1", "ledger-a", { startingCash, startingInvested });
}

/** The value written at `path`, relative to the user's root. */
function written(path: string): unknown {
  const values = update.mock.lastCall?.[1] as Record<string, unknown>;
  return values[path];
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-15T12:00:00.000Z") });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref: refAt } as never);
  stored = { [LEDGER]: { name: "Travel", createdOn: "2027-01-03" } };
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("updateLedger — starting balance during its month", () => {
  it("changes its cash and invested parts, keeping its order", async () => {
    stored[TRANSACTIONS] = { "ledger-a": startingBalance };
    await setStarting(200, 300);
    expect(written("budgetLedgerTransactions/ledger-a/ledger-a")).toMatchObject(
      { amount: 500, investedAmount: 300, order: "V" },
    );
  });

  it("removes it when both parts are $0", async () => {
    stored[TRANSACTIONS] = { "ledger-a": startingBalance };
    await setStarting(0, 0);
    expect(written("budgetLedgerTransactions/ledger-a/ledger-a")).toBeNull();
  });

  it("adds one on the creation day before that day's entries", async () => {
    stored[TRANSACTIONS] = {
      "tx-1": {
        ...startingBalance,
        kind: undefined,
        investedAmount: undefined,
      },
    };
    await setStarting(250, 0);
    const added = written("budgetLedgerTransactions/ledger-a/ledger-a") as {
      date: string;
      order: string;
    };
    expect([added.date, added.order < "V"]).toEqual(["2027-01-03", true]);
  });

  it("writes it with the ledger's settings in one update", async () => {
    stored[TRANSACTIONS] = { "ledger-a": startingBalance };
    await updateLedger("uid-1", "ledger-a", {
      name: "Trips",
      startingCash: 200,
      startingInvested: 300,
    });
    expect(written("budgetLedgers/ledger-a/name")).toBe("Trips");
  });
});

describe("updateLedger — starting balance after its month", () => {
  it("refuses once the month has ended", async () => {
    stored[LEDGER] = { name: "Travel", createdOn: "2026-12-10" };
    await expect(setStarting(200, 300)).rejects.toThrow(
      StartingBalanceClosedError,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses once the server has closed the month", async () => {
    stored["users/uid-1/reconciliations/2027-01/closed"] = { closedAt: 1 };
    await expect(setStarting(200, 300)).rejects.toThrow(
      StartingBalanceClosedError,
    );
  });

  it("refuses when the ledger's creation day isn't known", async () => {
    stored[LEDGER] = { name: "Travel" };
    await expect(setStarting(200, 300)).rejects.toThrow(
      StartingBalanceClosedError,
    );
  });
});
