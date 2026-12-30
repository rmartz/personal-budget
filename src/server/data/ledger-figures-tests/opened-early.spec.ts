import { beforeEach, describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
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
    ["the Ledger it reaches", { car: 0, home: undefined }, 1000, 0],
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
