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
  name: string;
  /** Aggressive's plan. */
  aggressive: Expected;
  /** Balanced's and Conservative's plan. */
  others: Expected;
  transactions: BudgetLedgerTransaction[];
}

interface Expected {
  notInvested: number;
  trade: number;
  unallocated: number;
}

// The first two are the issue's examples. How far the amounts go in every
// other case is in the specs of `not-invested.ts` and `recommendTrade`.
const cases: Case[] = [
  {
    aggressive: { notInvested: 0, trade: 800, unallocated: 1200 },
    cap: 1000,
    cash: 3000,
    holdings: 0,
    name: "a buy from the month before that wasn't made",
    others: { notInvested: 800, trade: 0, unallocated: 1200 },
    transactions: [
      makeDeposit(1000, "2026-11-01"),
      makeDeposit(800, "2026-12-05"),
    ],
  },
  {
    aggressive: { notInvested: 0, trade: -500, unallocated: 500 },
    cap: 500,
    cash: 2000,
    holdings: 3000,
    name: "a buy cut short that a Bill then calls to sell",
    others: { notInvested: 0, trade: -500, unallocated: 500 },
    transactions: [
      makeDeposit(4500, "2026-12-01"),
      makeBill(2000, "2027-01-01"),
    ],
  },
  {
    aggressive: { notInvested: 0, trade: 1000, unallocated: 1000 },
    cap: 500,
    cash: 2500,
    holdings: 3000,
    name: "a market drop",
    others: { notInvested: 1000, trade: 0, unallocated: 1000 },
    transactions: [ledger],
  },
  {
    aggressive: { notInvested: 0, trade: 600, unallocated: 0 },
    cap: 500,
    cash: 1100,
    holdings: 3000,
    name: "a market drop bigger than the cash left",
    others: { notInvested: 600, trade: 0, unallocated: 0 },
    transactions: [ledger],
  },
  // The Bill, due in the next month (#1360), needs $1,500 more than the
  // Ledger's $500 cash, and that comes first.
  {
    aggressive: { notInvested: 0, trade: 1000, unallocated: 500 },
    cap: 500,
    cash: 3500,
    holdings: 3000,
    name: "a market drop beside a Bill due just after the month",
    others: { notInvested: 1000, trade: 0, unallocated: 500 },
    transactions: [ledger, makeBill(2000, "2027-02-01")],
  },
  {
    aggressive: { notInvested: 0, trade: 500, unallocated: 0 },
    cap: 500,
    cash: 2500,
    holdings: 3000,
    name: "a market drop bigger than the cash that Bill leaves",
    others: { notInvested: 500, trade: 0, unallocated: 0 },
    transactions: [ledger, makeBill(2000, "2027-02-01")],
  },
];

describe("getMonthLedgerFigures — Ledger money not invested (#1368)", () => {
  describe.each(cases)(
    "$name",
    ({ aggressive, cap, cash, holdings, others, transactions }) => {
      it.each([
        [Aggressive, aggressive],
        [Balanced, others],
        [Conservative, others],
      ])("%s", async (posture, expected) => {
        store(transactions, cap);
        expect(await planFor(posture, cash, { holdings })).toEqual({
          cashGap: 0,
          ...expected,
        });
      });
    },
  );
});
