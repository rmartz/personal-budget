import { beforeEach, describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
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

const { Deposit } = BudgetLedgerTransactionType;

const rent = makeBill(1500, "2026-12-30");
const tax = makeBill(1500, "2027-01-20", "tax");
const makeDeposit = (amount: number) =>
  makeTransaction(Deposit, amount, "2026-11-01");

/** January opened on December 28, with Rent paid from the "bills" account. */
async function januaryOf(plan: Partial<Plan> = {}) {
  const result = await planOf({
    entered: { checking: 0, mm: 2000 },
    enteredAt: "2026-12-28",
    month: "2027-01",
    otherEveryday: 0,
    today: "2026-12-28",
    ...plan,
  });
  const targetOf = (id: string) =>
    result.accountTargets?.find(({ accountId }) => accountId === id)?.target;
  return {
    cashGap: result.cashGap,
    nearbyBills: result.nearbyBills,
    rentAccount: targetOf("bills"),
    taxAccount: targetOf("checking"),
    trade: result.recommendedInvestment,
    unallocated: result.unallocatedCash,
  };
}

const rentHeld = { held: [{ amount: 1500, id: rent.id }], stillToCome: 0 };
const days = ["2026-12-28", "2026-12-30", "2027-01-03"];

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([
    makeGoal({
      bill: { nextDueOn: "2027-03-01", payingAccountId: "bills" },
      id: "rent",
      ledgerId: "home",
      name: "Rent",
    }),
  ]);
});

describe("getMonthLedgerFigures — a Bill due before one its Ledger can't cover (#1360)", () => {
  it.each(days)(
    "holds it in full and leaves the later one short, seen on %s",
    async (today) => {
      store([makeDeposit(2000), rent, tax]);
      expect(await januaryOf({ today })).toEqual({
        cashGap: 1000,
        nearbyBills: rentHeld,
        rentAccount: 1500,
        taxAccount: 500,
        trade: 0,
        unallocated: 0,
      });
    },
  );

  describe.each([Posture.Aggressive, Posture.Balanced, Posture.Conservative])(
    "with investments, %s",
    (posture) => {
      it.each(days)("sells for the later one, seen on %s", async (today) => {
        store([makeDeposit(4000), rent, tax], 2000);
        expect(await januaryOf({ holdings: 2000, posture, today })).toEqual({
          cashGap: 0,
          nearbyBills: rentHeld,
          rentAccount: 1500,
          taxAccount: 1500,
          trade: -1000,
          unallocated: 0,
        });
      });

      it("sells the same once the first has left the balances", async () => {
        store([makeDeposit(4000), rent, tax], 2000);
        expect(
          await januaryOf({
            entered: { checking: 0, mm: 500 },
            enteredAt: "2026-12-31",
            holdings: 2000,
            posture,
            today: "2026-12-31",
          }),
        ).toMatchObject({ cashGap: 0, taxAccount: 1500, trade: -1000 });
      });
    },
  );
});

describe("getMonthLedgerFigures — two Bills before the month (#1360)", () => {
  const water = makeBill(1000, "2026-12-31", "water");

  it.each(days)(
    "holds the one its Ledger covers and is never short for the other, seen on %s",
    async (today) => {
      store([makeDeposit(1500), rent, water]);
      expect(
        await januaryOf({
          entered: { checking: 0, mm: 1500 },
          holdings: 2000,
          today,
        }),
      ).toMatchObject({
        cashGap: 0,
        nearbyBills: {
          held: [
            { amount: 1500, id: rent.id },
            { amount: 0, id: water.id },
          ],
          stillToCome: 1000,
        },
        rentAccount: 1500,
        trade: 0,
      });
    },
  );

  // The accounts really are $1,000 short of Rent then.
  it("still holds the first in full when the second was paid early", async () => {
    store([makeDeposit(1500), rent, water]);
    expect(
      await januaryOf({
        entered: { checking: 0, mm: 500 },
        holdings: 2000,
        paid: [water.id],
      }),
    ).toMatchObject({ cashGap: 0, rentAccount: 1500, trade: -1000 });
  });
});
