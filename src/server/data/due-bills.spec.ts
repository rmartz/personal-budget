import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({ getAdminDatabase: vi.fn() }));

import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
} from "@/lib/firebase/schema/savings-goals";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  writeDueBills,
  writeDueBillsBeforeRead,
} from "@/server/data/due-bills";

const now = new Date("2026-12-28T12:00:00.000Z");

// An in-memory database: enough of the Admin SDK's `ref` for `writeDueBills`,
// counting the reads and writes it makes.
let tree: Record<string, unknown>;
// Runs once, before the first write: another writer acting between the reads
// and the writes.
let meanwhile: (() => void) | undefined;
const reads: string[] = [];
const writes: string[] = [];

function at(path: string): unknown {
  return path
    .split("/")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[key]
          : undefined,
      tree,
    );
}

function put(path: string, value: unknown): void {
  const keys = path.split("/");
  const last = keys.pop() ?? "";
  let node = tree;
  for (const key of keys) {
    node[key] ??= {};
    node = node[key] as Record<string, unknown>;
  }
  node[last] = value;
}

function fakeRef(path: string): unknown {
  return {
    child: (child: string) => fakeRef(`${path}/${child}`),
    get: () => {
      reads.push(path);
      const value = at(path);
      return Promise.resolve({
        exists: () => value !== undefined,
        val: () => value ?? null,
      });
    },
    // As the Admin SDK does: the update runs first on an empty cache (null).
    // An abort ends it there. A write against a stored value is refused, and
    // the update runs again with what is stored.
    transaction: (update: (current: unknown) => unknown) => {
      meanwhile?.();
      meanwhile = undefined;
      const stored = at(path) ?? null;
      let next = update(null);
      if (next !== undefined && stored !== null) next = update(stored);
      if (next !== undefined && !(next === null && stored === null)) {
        writes.push(path);
        put(path, next ?? undefined);
      }
      return Promise.resolve({ committed: next !== undefined });
    },
    remove: () => {
      writes.push(path);
      put(path, undefined);
      return Promise.resolve();
    },
  };
}

function storeBill(
  nextDueOn: string,
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): void {
  const bill = makeGoal({
    id: "phone",
    name: "Phone",
    refills: true,
    createdAt: "2026-12-01",
    cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
    periodAmount: 60,
    bill: { nextDueOn },
    ...overrides,
  });
  delete bill.targetAmount;
  put(
    "users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone",
    budgetLedgerSavingsGoalToFirebase(bill),
  );
}

beforeEach(() => {
  tree = {};
  reads.length = 0;
  writes.length = 0;
  meanwhile = undefined;
  vi.mocked(getAdminDatabase).mockReturnValue({
    ref: fakeRef,
  } as unknown as ReturnType<typeof getAdminDatabase>);
});

describe("writeDueBills (#1291)", () => {
  it("reads only the Ledgers' records and writes nothing when no payment is due", async () => {
    storeBill("2027-02-12");
    await writeDueBills("uid-1", "2026-12-28", now);
    expect({ reads, writes }).toEqual({
      reads: ["users/uid-1/budgetLedgerSavingsGoals"],
      writes: [],
    });
  });

  it.each([
    ["closed", { closedAt: "2026-12-10" }],
    ["deleted", { deletedAt: "2026-12-10" }],
  ] as const)(
    "reads no transactions for a %s Bill, whose nextDueOn never moves",
    async (_state, overrides) => {
      storeBill("2026-12-15", overrides);
      await writeDueBills("uid-1", "2026-12-28", now);
      expect({ reads, writes }).toEqual({
        reads: ["users/uid-1/budgetLedgerSavingsGoals"],
        writes: [],
      });
    },
  );

  it("writes each due payment once, however many times it runs at once", async () => {
    storeBill("2027-01-01");
    await Promise.all([
      writeDueBills("uid-1", "2026-12-28", now),
      writeDueBills("uid-1", "2026-12-28", now),
    ]);
    await writeDueBills("uid-1", "2026-12-28", now);
    expect(
      writes.filter((path) => path.includes("budgetLedgerTransactions")),
    ).toEqual([
      "users/uid-1/budgetLedgerTransactions/ledger-1/phone_2027-01-01",
      "users/uid-1/budgetLedgerTransactions/ledger-1/phone_2027-01-15",
      "users/uid-1/budgetLedgerTransactions/ledger-1/phone_2027-01-29",
    ]);
  });

  it("moves nextDueOn past the payments it wrote", async () => {
    storeBill("2027-01-01");
    await writeDueBills("uid-1", "2026-12-28", now);
    expect(
      at("users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone/bill/nextDueOn"),
    ).toBe("2027-02-12");
  });

  it("never writes over a payment stored after it read", async () => {
    storeBill("2027-01-01");
    const edited = { amount: 72, date: "2027-01-01", type: "expense" };
    meanwhile = () => {
      put(
        "users/uid-1/budgetLedgerTransactions/ledger-1/phone_2027-01-01",
        edited,
      );
    };
    await writeDueBills("uid-1", "2026-12-28", now);
    expect(
      at("users/uid-1/budgetLedgerTransactions/ledger-1/phone_2027-01-01"),
    ).toBe(edited);
  });

  it("never moves nextDueOn back", async () => {
    storeBill("2027-01-01");
    meanwhile = () => {
      put(
        "users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone/bill/nextDueOn",
        "2027-03-01",
      );
    };
    await writeDueBills("uid-1", "2026-12-28", now);
    expect(
      at("users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone/bill/nextDueOn"),
    ).toBe("2027-03-01");
  });

  it("leaves no stub of a Bill deleted after it read", async () => {
    storeBill("2027-01-01");
    meanwhile = () => {
      put("users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone", undefined);
    };
    await writeDueBills("uid-1", "2026-12-28", now);
    expect(
      at("users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone"),
    ).toBeUndefined();
  });

  describe("a new schedule saved after it read", () => {
    beforeEach(() => {
      storeBill("2027-01-01");
      meanwhile = () => {
        storeBill("2027-01-10", {
          cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
        });
      };
    });

    it("leaves none of the old schedule's payments", async () => {
      await writeDueBills("uid-1", "2026-12-28", now);
      expect(at("users/uid-1/budgetLedgerTransactions/ledger-1")).toEqual({});
    });

    it("leaves nextDueOn where the new schedule put it", async () => {
      await writeDueBills("uid-1", "2026-12-28", now);
      expect(
        at(
          "users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone/bill/nextDueOn",
        ),
      ).toBe("2027-01-10");
    });
  });

  it("keeps the payments of a Bill another run moved on the same schedule", async () => {
    storeBill("2027-01-01");
    meanwhile = () => {
      put(
        "users/uid-1/budgetLedgerSavingsGoals/ledger-1/phone/bill/nextDueOn",
        "2027-03-01",
      );
    };
    await writeDueBills("uid-1", "2026-12-28", now);
    expect(
      Object.keys(
        at("users/uid-1/budgetLedgerTransactions/ledger-1") as object,
      ),
    ).toEqual(["phone_2027-01-01", "phone_2027-01-15", "phone_2027-01-29"]);
  });
});

describe("writeDueBillsBeforeRead", () => {
  it("writes for a browser whose 1st has begun, while it is still the 31st elsewhere", async () => {
    // 3 PM on Jan 1 in UTC+10, 5 PM on Dec 31 in UTC-12: February can be open.
    storeBill("2027-02-12");
    await writeDueBillsBeforeRead("uid-1", new Date("2027-01-01T05:00:00Z"));
    expect(writes).toContain(
      "users/uid-1/budgetLedgerTransactions/ledger-1/phone_2027-02-12",
    );
  });
});
