import { beforeEach, describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
import { listCreditCards } from "@/server/data/credit-cards";
import {
  makeBill,
  makeTransaction,
  opening,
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

/** The Ledger's $1,000 from before the month. */
const held = makeDeposit(1000, "2026-11-01");

/** $6,000 in the accounts, $3,000 of it kept, entered on December 1. */
async function cashOf(plan: Partial<Plan> & Pick<Plan, "today">) {
  const result = await planOf({
    entered: { checking: 3000, mm: 3000 },
    reserve: 3000,
    ...plan,
  });
  return {
    buy: result.recommendedInvestment,
    cashGap: result.cashGap,
    ledgerCash: result.ledgerCash,
    scheduled: result.scheduledDeposits,
    unallocated: result.unallocatedCash,
  };
}

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
});

describe("getMonthLedgerFigures — deposits scheduled for Ledgers (#1359)", () => {
  it("changes nothing when none is scheduled", async () => {
    store([held]);
    expect(await cashOf({ today: "2026-12-01" })).toEqual({
      buy: 0,
      cashGap: 0,
      ledgerCash: 1000,
      scheduled: undefined,
      unallocated: 2000,
    });
  });

  it("takes every deposit left in the month off the unallocated cash", async () => {
    store([
      held,
      makeDeposit(1000, "2026-12-05"),
      makeDeposit(500, "2026-12-20"),
      makeDeposit(9000, "2027-01-01"),
    ]);
    expect(await cashOf({ today: "2026-12-01" })).toMatchObject({
      ledgerCash: 1000,
      scheduled: { amount: 1500, notCovered: 0 },
      unallocated: 500,
    });
  });

  it("stops at $0 and says what the cash doesn't cover", async () => {
    store([held, makeDeposit(2600, "2026-12-20")]);
    expect(await cashOf({ today: "2026-12-01" })).toMatchObject({
      buy: 0,
      cashGap: 0,
      scheduled: { amount: 2600, notCovered: 600 },
      unallocated: 0,
    });
  });

  it("lowers a buy to the cash that isn't scheduled", async () => {
    // The $800 put in on the 1st is over the cash cap, so it is to invest.
    store(
      [held, makeDeposit(800, "2026-12-01"), makeDeposit(1500, "2026-12-20")],
      1000,
    );
    expect(await cashOf({ today: "2026-12-01" })).toMatchObject({
      buy: 500,
      cashGap: 0,
      scheduled: { amount: 1500, notCovered: 0 },
      unallocated: 0,
    });
  });

  it("takes money assigned after the balances off without a shortfall", async () => {
    store([
      held,
      makeDeposit(300, "2026-12-10"),
      makeDeposit(1500, "2026-12-20"),
    ]);
    expect(await cashOf({ today: "2026-12-10" })).toMatchObject({
      cashGap: 0,
      scheduled: { amount: 1800, notCovered: 0 },
      unallocated: 200,
    });
  });

  it("changes nothing as a deposit's date comes, until balances are newer", async () => {
    store([held, makeDeposit(1000, "2026-12-05")]);
    for (const today of ["2026-12-01", "2026-12-05", "2026-12-31"]) {
      expect(
        await cashOf({ entered: { checking: 3000, mm: 1400 }, today }),
      ).toEqual({
        buy: 0,
        cashGap: 0,
        ledgerCash: 1000,
        scheduled: { amount: 1000, notCovered: 600 },
        unallocated: 0,
      });
    }
    expect(
      await cashOf({
        entered: { checking: 3000, mm: 2400 },
        enteredAt: "2026-12-08",
        today: "2026-12-08",
      }),
    ).toEqual({
      buy: 0,
      cashGap: 0,
      ledgerCash: 2000,
      scheduled: undefined,
      unallocated: 400,
    });
  });

  it("counts a deposit dated on the day the balances were entered", async () => {
    store([held, makeDeposit(1000, "2026-12-05")]);
    expect(
      await cashOf({ enteredAt: "2026-12-05", today: "2026-12-05" }),
    ).toMatchObject({ ledgerCash: 2000, scheduled: undefined });
  });

  it("takes a January 1 deposit off January opened on December 29", async () => {
    store([
      held,
      makeDeposit(500, "2026-12-31"),
      makeDeposit(1000, "2027-01-01"),
    ]);
    for (const today of ["2026-12-29", "2027-01-01"]) {
      expect(
        await cashOf({ enteredAt: "2026-12-29", month: "2027-01", today }),
      ).toMatchObject({
        ledgerCash: 1000,
        scheduled: { amount: 1500, notCovered: 0 },
        unallocated: 500,
      });
    }
  });

  it("sells no holding as a gain when the first deposit is after the balances", async () => {
    store([makeDeposit(1000, "2026-12-05")]);
    for (const today of ["2026-12-01", "2026-12-10"]) {
      expect(
        await cashOf({
          holdings: 5000,
          posture: Posture.Conservative,
          today,
        }),
      ).toMatchObject({ buy: 0, scheduled: { amount: 1000, notCovered: 0 } });
    }
  });

  it("adds nothing to a sale that covers a shortfall", async () => {
    store([opening]);
    const plan = { holdings: 5000, today: "2026-12-01" };
    const before = await cashOf(plan);
    expect(before.buy).toBe(-2000);
    store([opening, makeDeposit(1000, "2026-12-20")]);
    expect(await cashOf(plan)).toEqual({
      ...before,
      scheduled: { amount: 1000, notCovered: 1000 },
    });
  });

  // A Ledger with $1,000 of cash and $3,000 invested, matched by the holdings.
  it.each([
    ["an expense", () => makeTransaction(Expense, 1500, "2026-12-12"), 2000],
    ["a Bill", () => makeBill(1500, "2026-12-12"), 3500],
  ])(
    "sells nothing for %s its scheduled deposit pays for",
    async (_name, makeSpending, checking) => {
      store(
        [
          makeDeposit(4000, "2026-11-01"),
          makeDeposit(500, "2026-12-10"),
          makeSpending(),
        ],
        1000,
      );
      for (const today of [
        "2026-12-01",
        "2026-12-10",
        "2026-12-12",
        "2026-12-31",
      ]) {
        expect(
          await cashOf({
            entered: { checking, mm: 1000 },
            holdings: 3000,
            reserve: 2000,
            today,
          }),
        ).toMatchObject({ buy: 0, cashGap: 0 });
      }
    },
  );

  it("still sells what the month's deposits don't pay for", async () => {
    store(
      [
        makeDeposit(4000, "2026-11-01"),
        makeDeposit(500, "2026-12-10"),
        makeBill(1800, "2026-12-12"),
      ],
      1000,
    );
    for (const today of ["2026-12-01", "2026-12-12"]) {
      expect(
        await cashOf({
          // The $1,000 in the Ledger and $500 more, which the deposit replaces.
          entered: { checking: 0, mm: 1500 },
          holdings: 3000,
          reserve: 0,
          today,
        }),
      ).toMatchObject({ buy: -300 });
    }
  });

  it("leaves no shortfall when a transfer moves a scheduled deposit on", async () => {
    const makeHalf = (type: BudgetLedgerTransactionType, ledgerId: string) =>
      makeTransaction(type, 500, "2026-12-12", {
        id: `move_${ledgerId}`,
        ledgerId,
        transferId: "move",
      });
    store(
      [
        makeTransaction(Deposit, 1000, "2026-11-01", { ledgerId: "trips" }),
        makeDeposit(500, "2026-12-10"),
        makeHalf(Expense, "home"),
        makeHalf(Deposit, "trips"),
      ],
      undefined,
      [{ cashCap: undefined, id: "trips", name: "Trips" }],
    );
    for (const today of ["2026-12-01", "2026-12-10", "2026-12-12"]) {
      expect(
        await cashOf({
          entered: { checking: 0, mm: 1000 },
          holdings: 3000,
          reserve: 0,
          today,
        }),
      ).toEqual({
        buy: 0,
        cashGap: 0,
        ledgerCash: 1000,
        scheduled: { amount: 500, notCovered: 500 },
        unallocated: 0,
      });
    }
  });
});
