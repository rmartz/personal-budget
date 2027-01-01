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

const makeDeposit = (amount: number, ledgerId: string) =>
  makeTransaction(BudgetLedgerTransactionType.Deposit, amount, "2026-11-01", {
    id: `deposit_${ledgerId}`,
    ledgerId,
  });

/**
 * $2,000 of Rent, on a Ledger with $500 in cash and $1,500 invested, so it lacks
 * $1,500. Another Ledger has $3,000 in cash, which is never used for it.
 */
async function cashOf(
  rent: ReturnType<typeof makeBill>,
  accountCash: number,
  plan: Partial<Plan>,
) {
  store([makeDeposit(2000, "home"), makeDeposit(3000, "car"), rent], 500, [
    { cashCap: undefined, id: "car", name: "Car" },
  ]);
  const result = await planOf({
    entered: { checking: 0, mm: accountCash },
    enteredAt: "2026-12-27",
    holdings: 1500,
    today: "2026-12-28",
    ...plan,
  });
  return {
    cashGap: result.cashGap,
    trade: result.recommendedInvestment,
    unallocated: result.unallocatedCash,
  };
}

const LEDGER_CASH = 3500;
const postures = [Posture.Aggressive, Posture.Balanced, Posture.Conservative];

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
});

// A Ledger short of cash must not cause a sale by itself: only a Bill that the
// unallocated cash can't cover either does, once its money has left.
describe.each([
  ["after", "2026-12", makeBill(2000, "2027-01-01")],
  ["before", "2027-01", makeBill(2000, "2026-12-30")],
])("a Bill due just %s the month (#1360)", (_due, month, rent) => {
  const paid = { month, paid: [rent.id], paidOn: "2026-12-28" };

  describe.each(postures)("%s", (posture) => {
    describe.each([
      { covers: "all", left: 100, sale: 0, unallocated: 1600 },
      { covers: "exactly all", left: 0, sale: 0, unallocated: 1500 },
      { covers: "part", left: 0, sale: -900, unallocated: 600 },
      { covers: "none", left: 0, sale: -1500, unallocated: 0 },
    ])(
      "with unallocated cash for $covers of what its Ledger lacks",
      ({ left, sale, unallocated }) => {
        const held = { cashGap: 0, trade: 0, unallocated: left };
        const cash = LEDGER_CASH + unallocated;

        it("sells nothing while it isn't paid", async () => {
          expect(await cashOf(rent, cash, { month, posture })).toEqual(held);
        });

        it("sells nothing while it is Paid but still in the balance", async () => {
          expect(await cashOf(rent, cash, { ...paid, posture })).toEqual(held);
        });

        it("sells only what isn't covered once the balance is without it", async () => {
          expect(
            await cashOf(rent, cash - 2000, {
              ...paid,
              enteredAt: "2026-12-28",
              posture,
            }),
          ).toEqual({ cashGap: 0, trade: sale, unallocated: left });
        });
      },
    );
  });

  it("is short by only what isn't covered when there is nothing to sell", async () => {
    expect(
      await cashOf(rent, LEDGER_CASH + 600 - 2000, {
        ...paid,
        enteredAt: "2026-12-28",
        holdings: 0,
      }),
    ).toMatchObject({ cashGap: 900, trade: 0 });
  });
});
