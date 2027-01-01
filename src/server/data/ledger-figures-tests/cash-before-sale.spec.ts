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
vi.mock("@/server/data/reconciliations", () => ({
  listReconciliations: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(),
}));
vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

const { Aggressive, Balanced, Conservative } = Posture;
const POSTURES = [Aggressive, Balanced, Conservative];
const { Deposit } = BudgetLedgerTransactionType;

/** A plan entered and viewed on `day`, with `cash` in the accounts. */
async function planFor(
  posture: Posture,
  { cash, day, ...plan }: { cash: number; day: string } & Partial<Plan>,
) {
  const result = await planOf({
    entered: { checking: 0, mm: cash },
    enteredAt: day,
    posture,
    today: day,
    ...plan,
  });
  return {
    trade: result.recommendedInvestment,
    unallocated: result.unallocatedCash,
  };
}

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
});

describe("getMonthLedgerFigures — cash before a sale (#1432)", () => {
  describe.each(POSTURES)("%s", (posture) => {
    // Home keeps $500 in cash with $1,000 invested, and pays $800 Rent.
    const rent = [
      makeTransaction(Deposit, 1500, "2026-12-01"),
      makeBill(800, "2027-01-10"),
    ];

    it.each([
      [5000, 0, 4700],
      [100, -200, 0],
      [0, -300, 0],
    ])(
      "sells only what $%d unallocated can't cover",
      async (spare, trade, unallocated) => {
        store(rent, 500);
        expect(
          await planFor(posture, {
            cash: 500 + spare,
            day: "2027-01-01",
            holdings: 1000,
            month: "2027-01",
          }),
        ).toEqual({ trade, unallocated });
      },
    );

    it("sells nothing for a deposit that takes the cash after it", async () => {
      store(
        [
          ...rent,
          makeTransaction(Deposit, 4900, "2027-01-20", { ledgerId: "other" }),
        ],
        500,
        [{ cashCap: undefined, id: "other", name: "Other" }],
      );
      const result = await planOf({
        entered: { checking: 0, mm: 5500 },
        enteredAt: "2027-01-01",
        holdings: 1000,
        month: "2027-01",
        posture,
        today: "2027-01-01",
      });
      expect(result).toMatchObject({
        cashGap: 0,
        recommendedInvestment: 0,
        scheduledDeposits: { amount: 4900, notCovered: 200 },
        unallocatedCash: 0,
      });
    });

    it("keeps what wasn't sold the next month", async () => {
      store(rent, 500);
      expect(
        await planFor(posture, {
          cash: 4700,
          day: "2027-02-01",
          earlierHoldings: { "2027-01-01": 1000 },
          holdings: 1000,
          month: "2027-02",
        }),
      ).toEqual({ trade: 0, unallocated: 4700 });
    });

    it("fills the next deposit's buy with it", async () => {
      store([...rent, makeTransaction(Deposit, 800, "2027-02-01")], 500);
      expect(
        await planFor(posture, {
          cash: 5500,
          day: "2027-02-01",
          earlierHoldings: { "2027-01-01": 1000 },
          holdings: 1000,
          month: "2027-02",
        }),
      ).toEqual({ trade: 0, unallocated: 5000 });
    });

    // Cases A and B from the issue, a month on: the rule starts in January.
    it("sells nothing for a second Bill after an early one", async () => {
      store(
        [
          makeTransaction(Deposit, 2000, "2026-12-01"),
          makeBill(400, "2027-01-30", "early"),
          makeBill(300, "2027-02-20"),
        ],
        500,
      );
      expect(
        await planFor(posture, {
          cash: 3100,
          day: "2027-01-31",
          earlierHoldings: { "2027-01-01": 1500 },
          holdings: 1500,
          month: "2027-02",
        }),
      ).toEqual({ trade: 0, unallocated: 2800 });
    });

    it.each([
      [3000, 0, 1500],
      [600, -900, 0],
    ])(
      "sells only what $%d can't cover of a Bill paid before the month",
      async (spare, trade, unallocated) => {
        store(
          [
            makeTransaction(Deposit, 2000, "2026-12-01"),
            makeTransaction(Deposit, 3000, "2026-12-01", { ledgerId: "other" }),
            makeBill(2000, "2027-01-30", "early"),
          ],
          500,
          [{ cashCap: undefined, id: "other", name: "Other" }],
        );
        expect(
          await planFor(posture, {
            cash: 500 + 3000 + spare - 2000,
            day: "2027-01-31",
            earlierHoldings: { "2027-01-01": 1500 },
            holdings: 1500,
            month: "2027-02",
          }),
        ).toEqual({ trade, unallocated });
      },
    );
  });
});
