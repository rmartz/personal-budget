import { beforeEach, describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { listCreditCards } from "@/server/data/credit-cards";
import {
  makeBill,
  makeTransaction,
  type Plan,
  planOf,
  store,
} from "@/server/data/ledger-figures-tests/fixtures";
import { listAllSavingsGoals } from "@/server/data/savings-goals";

vi.mock("@/server/data/credit-cards", () => ({ listCreditCards: vi.fn() }));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(),
}));
vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

const { Deposit, Expense } = BudgetLedgerTransactionType;

const makeDeposit = (amount: number, date: string) =>
  makeTransaction(Deposit, amount, date);

/** Stores the "rent" Bill's record, with how it is paid. */
function storeRent(
  bill: Partial<NonNullable<BudgetLedgerSavingsGoal["bill"]>>,
) {
  vi.mocked(listAllSavingsGoals).mockResolvedValue([
    makeGoal({
      bill: { nextDueOn: "2027-03-01", ...bill },
      id: "rent",
      ledgerId: "home",
      name: "Rent",
    }),
  ]);
}

/** $5,000 in the accounts, entered on December 1. */
async function cashOf(plan: Partial<Plan> = {}) {
  const result = await planOf({ today: "2026-12-01", ...plan });
  return {
    cashGap: result.cashGap,
    everyday: result.tierTargets.shortTerm,
    invested: result.nearbyBills?.invested,
    ledgerCash: result.ledgerCash,
    stillToCome: result.nearbyBills?.stillToCome,
    trade: result.recommendedInvestment,
    unallocated: result.unallocatedCash,
  };
}

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
});

describe("getMonthLedgerFigures — Bills due just after the month (#1360)", () => {
  it("moves what the Ledger holds to Everyday and changes nothing else", async () => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2027-01-01")]);
    expect(await cashOf()).toEqual({
      cashGap: 0,
      everyday: 2000,
      ledgerCash: 1000,
      stillToCome: 0,
      trade: 0,
      unallocated: 2000,
    });
  });

  it.each([
    ["the 5th", "2027-01-05", 2000],
    ["not the 6th", "2027-01-06", 0],
  ])("holds one due on %s", async (_, date, everyday) => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, date)]);
    expect(await cashOf()).toMatchObject({ everyday });
  });

  it("moves the money to the account that pays it, not away from it", async () => {
    storeRent({ payingAccountId: "bills" });
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2027-01-01")]);
    const { accountTargets, accountTransfers } = await planOf({
      entered: { checking: 1000, mm: 3500 },
      otherEveryday: 500,
      today: "2026-12-01",
    });
    expect(
      accountTargets?.find(({ accountId }) => accountId === "bills")?.target,
    ).toBe(2000);
    const net = (accountTransfers ?? []).reduce(
      (sum, { amount, fromAccountId, toAccountId }) =>
        sum +
        (toAccountId === "bills"
          ? amount
          : fromAccountId === "bills"
            ? -amount
            : 0),
      0,
    );
    expect(net).toBe(1500);
  });

  it("never holds one charged to a credit card", async () => {
    vi.mocked(listCreditCards).mockResolvedValue([
      { id: "rewards", name: "Rewards" },
    ] as Awaited<ReturnType<typeof listCreditCards>>);
    storeRent({ cardId: "rewards" });
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2027-01-01")]);
    expect(await cashOf()).toMatchObject({ everyday: 0, ledgerCash: 3000 });
  });

  it("holds nothing for one marked paid, and its Ledger gives it up", async () => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2027-01-01")]);
    expect(await cashOf({ paid: ["rent_2027-01-01"] })).toMatchObject({
      everyday: 0,
      ledgerCash: 1000,
      unallocated: 4000,
    });
  });
});

describe("getMonthLedgerFigures — a Ledger that hasn't collected yet (#1360)", () => {
  it("takes the rest from the unallocated cash", async () => {
    store([makeDeposit(500, "2026-11-01"), makeBill(2000, "2027-01-01")]);
    expect(await cashOf()).toMatchObject({
      everyday: 2000,
      ledgerCash: 0,
      stillToCome: 0,
      unallocated: 3000,
    });
  });

  it.each([Posture.Aggressive, Posture.Balanced, Posture.Conservative])(
    "sells nothing and says what is invested, %s",
    async (posture) => {
      // $700 in the accounts, $500 of it the Ledger's, and $2,000 invested.
      store(
        [makeDeposit(2500, "2026-11-01"), makeBill(2000, "2027-01-01")],
        500,
      );
      expect(
        await cashOf({
          entered: { checking: 200, mm: 500 },
          holdings: 2000,
          posture,
        }),
      ).toEqual({
        cashGap: 0,
        everyday: 700,
        ledgerCash: 0,
        invested: 1300,
        stillToCome: 0,
        trade: 0,
        unallocated: 0,
      });
    },
  );

  it("counts a deposit scheduled for the same Bill once", async () => {
    store([
      makeDeposit(500, "2026-11-01"),
      makeDeposit(1500, "2026-12-20"),
      makeBill(2000, "2027-01-01"),
    ]);
    const result = await planOf({ today: "2026-12-01" });
    expect(result.tierTargets.shortTerm).toBe(2000);
    expect(result.scheduledDeposits).toBeUndefined();
    expect(result.unallocatedCash).toBe(3000);
  });

  it("leaves scheduled what that deposit brings beyond the Bill", async () => {
    store([
      makeDeposit(500, "2026-11-01"),
      makeDeposit(1800, "2026-12-20"),
      makeBill(2000, "2027-01-01"),
    ]);
    const result = await planOf({ today: "2026-12-01" });
    expect(result.scheduledDeposits).toEqual({ amount: 300, stillToCome: 0 });
    expect(result.unallocatedCash).toBe(2700);
  });

  it("lowers a buy to keep the cash", async () => {
    // $4,000 over the $500 cap is to invest; $4,500 of the $5,000 is the
    // Ledger's, and the Bill needs $1,500 more than its $500.
    store([makeDeposit(4500, "2026-12-01"), makeBill(2000, "2027-01-01")], 500);
    expect(await cashOf()).toMatchObject({
      everyday: 2000,
      stillToCome: 0,
      trade: 3000,
      unallocated: 0,
    });
  });
});

describe("getMonthLedgerFigures — the next month counts it once (#1360)", () => {
  const january = {
    enteredAt: "2027-01-01",
    month: "2027-01",
    today: "2027-01-01",
  };

  beforeEach(() => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2027-01-01")]);
  });

  it("holds it while it hasn't left", async () => {
    expect(await cashOf(january)).toMatchObject({
      everyday: 2000,
      ledgerCash: 1000,
      unallocated: 2000,
    });
  });

  it("holds nothing once it has left and is marked paid", async () => {
    expect(
      await cashOf({
        ...january,
        entered: { checking: 0, mm: 3000 },
        paid: ["rent_2027-01-01"],
      }),
    ).toMatchObject({ everyday: 0, ledgerCash: 1000, unallocated: 2000 });
  });

  it("holds nothing once the balances are entered after it", async () => {
    expect(
      await cashOf({
        ...january,
        entered: { checking: 0, mm: 3000 },
        enteredAt: "2027-01-02",
        today: "2027-01-02",
      }),
    ).toMatchObject({ everyday: 0, ledgerCash: 1000, unallocated: 2000 });
  });
});

describe("getMonthLedgerFigures — a month opened before it starts (#1360)", () => {
  const early = {
    enteredAt: "2026-12-28",
    month: "2027-01",
    today: "2026-12-28",
  };

  it.each([
    ["to come", "2026-12-28"],
    ["posted since", "2027-01-03"],
  ])(
    "holds one due between the entry day and the 1st, %s",
    async (_, today) => {
      store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2026-12-30")]);
      expect(await cashOf({ ...early, today })).toMatchObject({
        everyday: 2000,
        ledgerCash: 1000,
        unallocated: 2000,
      });
    },
  );

  it("holds none due before the entry day", async () => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2026-12-27")]);
    expect(await cashOf(early)).toMatchObject({
      everyday: 0,
      ledgerCash: 1000,
      stillToCome: undefined,
      unallocated: 4000,
    });
  });

  it("drops it once the balances are entered after it", async () => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2026-12-30")]);
    expect(
      await cashOf({ ...early, enteredAt: "2027-01-02", today: "2027-01-02" }),
    ).toMatchObject({ everyday: 0, ledgerCash: 1000 });
  });

  it("counts one as paid when only its own account was entered after it", async () => {
    store([makeDeposit(3000, "2026-11-01"), makeBill(2000, "2026-12-30")]);
    expect(
      await cashOf({
        ...early,
        entered: { checking: 0, mm: 3000 },
        enteredAt: "2026-12-31",
        mmEnteredAt: "2026-12-28",
        today: "2026-12-31",
      }),
    ).toMatchObject({ everyday: 0, ledgerCash: 1000, unallocated: 2000 });
  });

  describe.each([
    ["no cash cap", 500, undefined, { stillToCome: 1300 }],
    [
      "the rest invested over a cash cap",
      2500,
      500,
      { invested: 1300, stillToCome: 0 },
    ],
  ])("a Ledger short of cash, %s", (_, deposited, cashCap, rest) => {
    it.each(
      // A lead with no cap to invest over is Conservative's to sell anyway.
      [Posture.Aggressive, Posture.Balanced, Posture.Conservative].filter(
        (posture) => cashCap !== undefined || posture !== Posture.Conservative,
      ),
    )("reads the same before, on and after its day, %s", async (posture) => {
      store(
        [makeDeposit(deposited, "2026-11-01"), makeBill(2000, "2026-12-30")],
        cashCap,
      );
      for (const today of ["2026-12-28", "2026-12-30", "2027-01-03"]) {
        expect(
          await cashOf({
            ...early,
            entered: { checking: 200, mm: 500 },
            holdings: 2000,
            posture,
            today,
          }),
        ).toEqual({
          cashGap: 0,
          everyday: 700,
          ledgerCash: 0,
          ...rest,
          trade: 0,
          unallocated: 0,
        });
      }
    });
  });

  // A deposit on the 5th pays for a transfer out of the same Ledger on the 6th.
  it.each([
    ["the Ledger it leaves", { car: undefined, home: 0 }, 2000, 0],
    ["the Ledger it reaches", { car: 0, home: undefined }, 1000, -1000],
  ])(
    "reads the same as it posts beside a scheduled transfer, with %s investing",
    async (_, caps, holdings, trade) => {
      const transferId = "to-car";
      store(
        [
          makeDeposit(1000, "2026-11-01"),
          makeDeposit(1000, "2027-01-05"),
          makeTransaction(Expense, 1000, "2027-01-06", { transferId }),
          makeTransaction(Deposit, 1000, "2027-01-06", {
            ledgerId: "car",
            transferId,
          }),
          makeBill(1000, "2026-12-30"),
        ],
        caps.home,
        [{ cashCap: caps.car, id: "car", name: "Car" }],
      );
      for (const today of ["2026-12-28", "2026-12-30"]) {
        expect(
          await cashOf({
            ...early,
            entered: { checking: 1000, mm: 2000 },
            holdings,
            posture: Posture.Conservative,
            today,
          }),
        ).toMatchObject({ trade });
      }
    },
  );

  it("sells nothing for one due on the entry day either", async () => {
    store([makeDeposit(500, "2026-11-01"), makeBill(2000, "2026-12-28")]);
    expect(
      await cashOf({
        ...early,
        entered: { checking: 200, mm: 500 },
        holdings: 2000,
      }),
    ).toMatchObject({ cashGap: 0, stillToCome: 1300, trade: 0 });
  });
});

describe("getMonthLedgerFigures — a month already short of cash (#1360)", () => {
  it("keeps the same gap and sale with a nearby Bill", async () => {
    const own = [makeDeposit(500, "2026-11-01"), makeBill(2000, "2026-12-05")];
    const short = { entered: { checking: 200, mm: 500 }, holdings: 800 };
    store(own);
    const without = await cashOf(short);
    store([...own, makeBill(900, "2027-01-02", "car")]);
    expect(await cashOf(short)).toEqual({ ...without, stillToCome: 900 });
    expect([without.trade, without.cashGap]).toEqual([-800, 500]);
  });
});
