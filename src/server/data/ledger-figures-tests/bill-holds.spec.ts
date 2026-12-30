import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import { listCreditCards } from "@/server/data/credit-cards";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllSavingsGoals } from "@/server/data/savings-goals";
import { listAllTransactions } from "@/server/data/transactions";

vi.mock("@/server/data/credit-cards", () => ({ listCreditCards: vi.fn() }));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(),
}));
vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

const { Deposit, Expense } = BudgetLedgerTransactionType;

function transaction(
  type: BudgetLedgerTransactionType,
  amount: number,
  date: string,
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    amount,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    date,
    description: "Sample",
    id: `${type}_${String(amount)}_${date}`,
    ledgerId: "home",
    order: "V",
    type,
    ...overrides,
  };
}

const bill = (amount: number, date: string, billId = "rent") =>
  transaction(Expense, amount, date, {
    billDueOn: date,
    goalId: billId,
    id: `${billId}_${date}`,
  });

const opening = transaction(Deposit, 5000, "2026-11-01");

function store(transactions: BudgetLedgerTransaction[], cashCap?: number) {
  vi.mocked(listLedgerRecords).mockResolvedValue([
    { cashCap, id: "home", name: "Home" },
  ]);
  vi.mocked(listAllTransactions).mockResolvedValue(transactions);
}

beforeEach(() => {
  vi.mocked(listCreditCards).mockResolvedValue([]);
  vi.mocked(listAllSavingsGoals).mockResolvedValue([]);
});

interface Plan {
  /** When the balances were entered. */
  enteredAt?: string;
  entered?: { checking: number; mm: number };
  holdings?: number;
  month?: string;
  /** The payments marked paid, by transaction id (#1352). */
  paid?: string[];
  today: string;
}

/** The month's whole result, viewed on `today`. */
async function planOf({
  entered = { checking: 2000, mm: 3000 },
  enteredAt = "2026-12-01",
  holdings = 0,
  month = "2026-12",
  paid = [],
  today,
}: Plan) {
  const { billPayments, ledgers } = await getMonthLedgerFigures(
    "uid-1",
    monthBounds(month)!,
    today,
  );
  const at = new Date(`${enteredAt}T12:00:00.000Z`);
  return resultOf({
    accountBalances: entered,
    accounts: [
      {
        id: "checking",
        name: "Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "mm",
        name: "Money market",
        tier: ReconciliationAccountTier.LongTerm,
      },
    ],
    billPayments,
    cashEnteredAt: { checking: at, mm: at },
    cashEnteredOn: { checking: enteredAt, mm: enteredAt },
    holdingBalances: { index: holdings },
    holdings: [{ id: "index", targetPercent: 100 }],
    ledgers,
    paidBillPayments: Object.fromEntries(paid.map((id) => [id, true as const])),
    posture: Posture.Balanced,
  });
}

const VIEWED = ["2026-12-01", "2026-12-15", "2026-12-31", "2027-01-20"];

describe("getMonthLedgerFigures — the month's Bills, held until paid", () => {
  // The Ledger and the bank both hold $5,000 on December 1.
  it("frees no cash as a Bill posts", async () => {
    store([opening, bill(1800, "2026-12-05")]);
    for (const today of ["2026-12-01", "2026-12-10"]) {
      const { cashGap, ledgerCash, tierTargets, unallocatedCash } =
        await planOf({ today });
      expect({
        cashGap,
        everyday: tierTargets.shortTerm,
        ledgerCash,
        unallocatedCash,
      }).toEqual({
        cashGap: 0,
        everyday: 1800,
        ledgerCash: 3200,
        unallocatedCash: 0,
      });
    }
  });

  it("holds a Bill dated on the day the balances were entered", async () => {
    store([opening, bill(1800, "2026-12-05")]);
    const { cashGap } = await planOf({
      entered: { checking: 200, mm: 3000 },
      enteredAt: "2026-12-05",
      today: "2026-12-10",
    });
    expect(cashGap).toBe(1800);
  });

  it("isn't short by a Bill gone before they were entered, on whatever day (#1352)", async () => {
    store([opening, bill(1800, "2026-12-05")]);
    for (const today of VIEWED) {
      const { cashGap, ledgerCash, unallocatedCash } = await planOf({
        entered: { checking: 200, mm: 3000 },
        enteredAt: "2026-12-10",
        today,
      });
      expect({ cashGap, ledgerCash, unallocatedCash }).toEqual({
        cashGap: 0,
        ledgerCash: 3200,
        unallocatedCash: 0,
      });
    }
  });

  it("isn't short by it once it is marked paid, on whatever day (#1352)", async () => {
    store([opening, bill(1800, "2026-12-05")]);
    for (const today of VIEWED) {
      const { cashGap, ledgerCash, unallocatedCash } = await planOf({
        entered: { checking: 200, mm: 3000 },
        paid: ["rent_2026-12-05"],
        today,
      });
      expect({ cashGap, ledgerCash, unallocatedCash }).toEqual({
        cashGap: 0,
        ledgerCash: 3200,
        unallocatedCash: 0,
      });
    }
  });

  it.each([
    { enteredAt: "2026-12-01", held: 1980 },
    { enteredAt: "2026-12-15", held: 180 },
    { enteredAt: "2026-12-31", held: 60 },
  ])(
    "holds $held for balances entered on $enteredAt, on whatever day",
    async ({ enteredAt, held }) => {
      store([
        opening,
        bill(1800, "2026-12-01"),
        bill(120, "2026-12-15", "electric"),
        bill(60, "2026-12-31", "phone"),
        bill(9000, "2027-01-01"),
      ]);
      const expected = await planOf({ enteredAt, today: "2026-12-01" });
      expect(expected.tierTargets.shortTerm).toBe(held);
      expect(expected.ledgerCash).toBe(3020);
      for (const today of VIEWED) {
        expect(await planOf({ enteredAt, today })).toEqual(expected);
      }
    },
  );

  it("keeps the cash cap's split and the investment target as Bills post", async () => {
    // $1,000 stays cash and $4,000 is invested. The Bill takes the $1,000
    // and $800 of what is invested, and the deposit before it is invested.
    store(
      [
        opening,
        transaction(Deposit, 300, "2026-12-01"),
        bill(1800, "2026-12-20"),
      ],
      1000,
    );
    const figuresOn = async (today: string) =>
      (await getMonthLedgerFigures("uid-1", monthBounds("2026-12")!, today))
        .ledgers;
    const first = await figuresOn("2026-12-01");
    expect(first).toMatchObject([
      {
        cashBalance: 0,
        investmentBalance: 3500,
        monthlyInvestmentTarget: -500,
      },
    ]);
    for (const today of VIEWED) {
      expect(await figuresOn(today)).toEqual(first);
      expect(await planOf({ holdings: 4000, today })).toEqual(
        await planOf({ holdings: 4000, today: "2026-12-01" }),
      );
    }
  });

  it("holds January's Bills when it is opened on December 29", async () => {
    store([opening, bill(1800, "2027-01-01"), bill(120, "2027-01-20", "gas")]);
    const early = await planOf({ month: "2027-01", today: "2026-12-29" });
    expect([early.tierTargets.shortTerm, early.ledgerCash]).toEqual([
      1920, 3080,
    ]);
    expect(await planOf({ month: "2027-01", today: "2027-01-31" })).toEqual(
      early,
    );
  });

  it("leaves December's last Bill out of January until it posts", async () => {
    store([opening, bill(400, "2026-12-30", "phone")]);
    const cashOn = async (today: string) =>
      (await planOf({ month: "2027-01", today })).ledgerCash;
    expect([await cashOn("2026-12-29"), await cashOn("2026-12-30")]).toEqual([
      5000, 4600,
    ]);
  });

  it.each([
    ["a deposit", transaction(Deposit, 700, "2026-12-15"), 5700],
    ["an expense", transaction(Expense, 700, "2026-12-15"), 4300],
  ])("counts %s from its date", async (_name, scheduled, after) => {
    store([opening, scheduled]);
    const cashOn = async (today: string) =>
      (await planOf({ today })).ledgerCash;
    expect([await cashOn("2026-12-14"), await cashOn("2026-12-15")]).toEqual([
      5000,
      after,
    ]);
  });

  it("counts a Bill charged to a card from its date, and never holds it", async () => {
    vi.mocked(listCreditCards).mockResolvedValue([
      { id: "rewards", name: "Rewards" },
    ]);
    vi.mocked(listAllSavingsGoals).mockResolvedValue([
      makeGoal({
        bill: { cardId: "rewards", nextDueOn: "2027-02-15" },
        id: "stream",
        ledgerId: "home",
      }),
    ]);
    store([opening, bill(700, "2026-12-15", "stream")]);
    const plans = [
      await planOf({ today: "2026-12-14" }),
      await planOf({ today: "2026-12-15" }),
    ];
    expect(plans.map((p) => [p.tierTargets.shortTerm, p.ledgerCash])).toEqual([
      [0, 5000],
      [0, 4300],
    ]);
  });
});

describe("a Bill on a Ledger that never had a deposit", () => {
  it.each(["2026-12-01", "2026-12-31"])(
    "leaves the Ledgers unused on %s, so no holding looks like a gain to sell",
    async (today) => {
      store([bill(1800, "2026-12-20")]);
      const { billPayments, ledgers } = await getMonthLedgerFigures(
        "uid-1",
        monthBounds("2026-12")!,
        today,
      );
      expect({ held: billPayments.length, ledgers }).toEqual({
        held: 1,
        ledgers: [],
      });
    },
  );
});
