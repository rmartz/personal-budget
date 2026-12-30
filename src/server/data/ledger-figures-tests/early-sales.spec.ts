import { describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeBill,
  makeTransaction,
  type Plan,
  planOf,
  store,
} from "@/server/data/ledger-figures-tests/fixtures";

vi.mock("@/server/data/credit-cards", () => ({
  listCreditCards: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

const { Deposit, Expense } = BudgetLedgerTransactionType;

const makeDeposit = (ledgerId: string, amount: number, date: string) =>
  makeTransaction(Deposit, amount, date, {
    id: `${ledgerId}_${date}`,
    ledgerId,
  });

/** Both halves of a transfer between Ledgers. */
const makeTransfer = (
  amount: number,
  date: string,
  from: string,
  to: string,
  transferId = "move",
) =>
  [
    { ledgerId: from, type: Expense },
    { ledgerId: to, type: Deposit },
  ].map(({ ledgerId, type }) =>
    makeTransaction(type, amount, date, {
      id: `${transferId}_${ledgerId}`,
      ledgerId,
      transferId,
    }),
  );

const TRIPS = { cashCap: 1000, id: "trips", name: "Trips" };

/** $1,000 of cash and $3,000 invested, at a $1,000 cash cap. */
const invested = makeDeposit("home", 4000, "2026-11-01");

/** The trade on each day, with $3,000 of holdings and plenty of cash. */
async function tradesOn(days: string[], plan: Partial<Plan> = {}) {
  const trades: number[] = [];
  for (const today of days) {
    const { recommendedInvestment } = await planOf({
      entered: { checking: 5000, mm: 5000 },
      holdings: 3000,
      ...plan,
      today,
    });
    trades.push(recommendedInvestment);
  }
  return trades;
}

describe("deposits scheduled for Ledgers never cause a sale (#1359)", () => {
  it.each([
    ["an expense", makeTransaction(Expense, 1700, "2026-12-20")],
    ["a Bill", makeBill(1700, "2026-12-20")],
  ])(
    "nets one Ledger's scheduled deposit against %s in another",
    async (_name, spending) => {
      store(
        [
          invested,
          makeDeposit("trips", 1000, "2026-11-01"),
          makeDeposit("trips", 700, "2026-12-05"),
          spending,
        ],
        1000,
        [TRIPS],
      );
      expect(
        await tradesOn(["2026-12-05", "2026-12-20", "2026-12-31"]),
      ).toEqual([0, 0, 0]);
    },
  );

  const january = {
    enteredAt: "2026-12-27",
    month: "2027-01",
    posture: Posture.Conservative,
  };
  const januaryDays = ["2026-12-28", "2026-12-30", "2027-01-05"];

  it("sells no gain that spending before an early month makes", async () => {
    store(
      [
        invested,
        makeDeposit("home", 500, "2026-12-28"),
        makeTransaction(Expense, 1500, "2026-12-30"),
      ],
      1000,
    );
    expect(await tradesOn(januaryDays, january)).toEqual([0, 0, 0]);
  });

  it("doesn't sell back what was bought for a deposit before an early month", async () => {
    store([invested, makeDeposit("home", 800, "2026-12-28")], 1000);
    expect(await tradesOn(januaryDays, { ...january, holdings: 3800 })).toEqual(
      [0, 0, 0],
    );
  });

  it("doesn't sell back an unrecorded buy, but sells a gain beyond it", async () => {
    store([invested, makeDeposit("home", 800, "2026-12-10")], 1000);
    const conservative = { posture: Posture.Conservative };
    expect(
      await tradesOn(["2026-12-11"], { ...conservative, holdings: 3800 }),
    ).toEqual([0]);
    expect(
      await tradesOn(["2026-12-11"], { ...conservative, holdings: 4000 }),
    ).toEqual([-200]);
  });
});

describe("a buy recorded for a scheduled deposit (#1359)", () => {
  it("isn't taken off the unallocated cash twice", async () => {
    store([invested, makeDeposit("home", 800, "2026-12-10")], 1000);
    const plan = { entered: { checking: 0, mm: 3000 }, today: "2026-12-11" };
    const before = await planOf({ ...plan, holdings: 3000 });
    const after = await planOf({ ...plan, bought: 800, holdings: 3800 });
    expect(before.unallocatedCash).toBe(1200);
    expect(after.unallocatedCash).toBe(1200);
    expect(after.scheduledDeposits).toBeUndefined();
  });

  it("still counts a deposit whose money a catch-up buy didn't cover", async () => {
    store([invested, makeDeposit("home", 800, "2026-12-10")], 1000);
    const { scheduledDeposits } = await planOf({
      bought: 800,
      entered: { checking: 0, mm: 3000 },
      // $800 behind before the buy, so it only brought them level.
      holdings: 3000,
      today: "2026-12-11",
    });
    expect(scheduledDeposits?.amount).toBe(800);
  });
});

describe("a transfer between Ledgers while a deposit is scheduled (#1359)", () => {
  it("counts from its date when its Ledger already holds the money", async () => {
    store(
      [
        makeDeposit("trips", 500, "2026-11-01"),
        makeDeposit("trips", 100, "2026-12-10"),
        makeBill(500, "2026-12-13"),
        ...makeTransfer(500, "2026-12-12", "trips", "home"),
      ],
      undefined,
      [TRIPS],
    );
    expect(
      await tradesOn(["2026-12-12", "2026-12-20"], {
        entered: { checking: 500, mm: 0 },
      }),
    ).toEqual([0, 0]);
  });

  it("waits only for what its Ledger doesn't hold", async () => {
    store(
      [
        makeDeposit("home", 1000, "2026-11-01"),
        makeDeposit("home", 200, "2026-12-10"),
        ...makeTransfer(1200, "2026-12-12", "home", "trips"),
        { ...makeBill(1200, "2026-12-15"), ledgerId: "trips" },
      ],
      undefined,
      [TRIPS],
    );
    expect(
      await tradesOn(["2026-12-20"], { entered: { checking: 1200, mm: 0 } }),
    ).toEqual([0]);
  });

  it.each(["first", "last"])(
    "waits when an earlier one listed %s does",
    async (place) => {
      const intoTrips = makeTransfer(500, "2026-12-12", "home", "trips", "in");
      const outOfTrips = makeTransfer(500, "2026-12-12", "trips", "car", "out");
      store(
        [
          makeDeposit("car", 1000, "2026-11-01"),
          makeDeposit("home", 500, "2026-12-10"),
          ...(place === "first"
            ? [...intoTrips, ...outOfTrips]
            : [...outOfTrips, ...intoTrips]),
        ],
        undefined,
        [TRIPS, { cashCap: undefined, id: "car", name: "Car" }],
      );
      const { ledgerCash, recommendedInvestment, scheduledDeposits } =
        await planOf({
          entered: { checking: 1000, mm: 0 },
          holdings: 3000,
          today: "2026-12-20",
        });
      expect(recommendedInvestment).toBe(0);
      expect(ledgerCash).toBe(1000);
      expect(scheduledDeposits?.amount).toBe(500);
    },
  );

  it("counts deposits by day whichever Ledger is stored first", async () => {
    store(
      [
        makeDeposit("home", 300, "2026-12-20"),
        makeDeposit("trips", 200, "2026-12-05"),
      ],
      undefined,
      [TRIPS],
    );
    const { ledgerCash, scheduledDeposits } = await planOf({
      today: "2026-12-31",
    });
    expect(ledgerCash).toBe(0);
    expect(scheduledDeposits?.amount).toBe(500);
  });
});
