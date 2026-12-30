import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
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

const { Aggressive, Balanced, Conservative } = Posture;
const { Deposit } = BudgetLedgerTransactionType;

const makeDeposit = (amount: number, date: string) =>
  makeTransaction(Deposit, amount, date);

/** January 1's plan: `cash` in the accounts, all of it in Long-term. */
async function planFor(
  posture: Posture,
  cash: number,
  overrides: Partial<Plan> = {},
) {
  const result = await planOf({
    entered: { checking: 0, mm: cash },
    enteredAt: "2027-01-01",
    month: "2027-01",
    posture,
    today: "2027-01-01",
    ...overrides,
  });
  return {
    cashGap: result.cashGap,
    notInvested: result.trade?.notInvested ?? 0,
    trade: result.recommendedInvestment,
    unallocated: result.unallocatedCash,
  };
}

/** $4,500 in a Ledger that keeps $500 in cash and invests $4,000. */
const ledger = makeDeposit(4500, "2026-11-01");

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
});

interface Case {
  cap: number;
  cash: number;
  holdings: number;
  /** What each posture trades, leaves not invested and leaves unallocated. */
  plans: [Posture, [number, number, number]][];
  transactions: BudgetLedgerTransaction[];
}

const same = (plan: [number, number, number]): Case["plans"] =>
  [Aggressive, Balanced, Conservative].map((posture) => [posture, plan]);

/** Only Aggressive buys `amount` back; the others leave it not invested. */
const boughtBack = (amount: number, unallocated: number): Case["plans"] => [
  [Aggressive, [amount, 0, unallocated]],
  [Balanced, [0, amount, unallocated]],
  [Conservative, [0, amount, unallocated]],
];

const cases: Record<string, Case> = {
  "a buy from the month before that wasn't made": {
    cap: 1000,
    cash: 3000,
    holdings: 0,
    plans: boughtBack(800, 1200),
    transactions: [
      makeDeposit(1000, "2026-11-01"),
      makeDeposit(800, "2026-12-05"),
    ],
  },
  "a buy cut short that a Bill then calls to sell": {
    cap: 500,
    cash: 2000,
    holdings: 3000,
    plans: same([-500, 0, 500]),
    transactions: [
      makeDeposit(4500, "2026-12-01"),
      makeBill(2000, "2027-01-01"),
    ],
  },
  "a market drop": {
    cap: 500,
    cash: 2500,
    holdings: 3000,
    plans: boughtBack(1000, 1000),
    transactions: [ledger],
  },
  "a market drop bigger than the cash left": {
    cap: 500,
    cash: 1100,
    holdings: 3000,
    plans: boughtBack(600, 0),
    transactions: [ledger],
  },
  "a market drop smaller than the sale a Bill calls for": {
    cap: 500,
    cash: 2500,
    holdings: 3000,
    plans: same([-500, 0, 1000]),
    transactions: [ledger, makeBill(2000, "2027-01-10")],
  },
  "a market drop bigger than the sale a Bill calls for": {
    cap: 500,
    cash: 2500,
    holdings: 1000,
    plans: boughtBack(500, 0),
    transactions: [ledger, makeBill(2000, "2027-01-10")],
  },
  "a market drop with cash short": {
    cap: 500,
    cash: 500,
    holdings: 3000,
    plans: same([-1500, 0, 0]),
    transactions: [ledger, makeBill(2000, "2027-01-10")],
  },
  "a market drop with deposits scheduled": {
    cap: 500,
    cash: 2500,
    holdings: 3000,
    plans: boughtBack(500, 0),
    transactions: [ledger, makeDeposit(1500, "2027-01-20")],
  },
};

const rows = Object.entries(cases).flatMap(([name, { plans, ...setup }]) =>
  plans.map(([posture, plan]) => ({ name, plan, posture, setup })),
);

describe("getMonthLedgerFigures — Ledger money not invested (#1368)", () => {
  it.each(rows)("$name, $posture", async ({ plan, posture, setup }) => {
    const [trade, notInvested, unallocated] = plan;
    store(setup.transactions, setup.cap);
    expect(
      await planFor(posture, setup.cash, { holdings: setup.holdings }),
    ).toEqual({ cashGap: 0, notInvested, trade, unallocated });
  });
});
