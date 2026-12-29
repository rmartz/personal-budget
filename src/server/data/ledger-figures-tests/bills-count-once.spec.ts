import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllTransactions } from "@/server/data/transactions";

vi.mock("@/server/data/credit-cards", () => ({
  listCreditCards: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

const OPENING = 20000;

function makeTransaction(
  overrides: Pick<BudgetLedgerTransaction, "amount" | "date" | "id"> &
    Partial<BudgetLedgerTransaction>,
): BudgetLedgerTransaction {
  return {
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    description: "Electric",
    ledgerId: "home",
    order: "V",
    type: BudgetLedgerTransactionType.Expense,
    ...overrides,
  };
}

// Each amount is distinct, so a total says exactly which payments are in it.
const PAYMENTS = [
  { amount: 1, date: "2027-01-10" },
  { amount: 2, date: "2027-01-20" },
  { amount: 4, date: "2027-01-25" },
  { amount: 8, date: "2027-02-10" },
  { amount: 16, date: "2027-02-19" },
  { amount: 32, date: "2027-02-20" },
  { amount: 64, date: "2027-03-20" },
];

beforeEach(() => {
  vi.mocked(listLedgerRecords).mockResolvedValue([
    { cashCap: undefined, id: "home", name: "Home" },
  ]);
  vi.mocked(listAllTransactions).mockResolvedValue([
    makeTransaction({
      amount: OPENING,
      date: "2026-12-01",
      id: "opening",
      type: BudgetLedgerTransactionType.Deposit,
    }),
    ...PAYMENTS.map(({ amount, date }) =>
      makeTransaction({
        amount,
        billDueOn: date,
        date,
        goalId: "electric",
        id: `electric_${date}`,
      }),
    ),
  ]);
});

/** What `month`'s plan keeps for the Bills, its figures read on `today`. */
async function keptIn(month: string, today: string, enteredOn: string) {
  const { billPayments, ledgers } = await getMonthLedgerFigures(
    "uid-1",
    monthBounds(month)!,
    today,
  );
  const { ledgerCash, tierTargets } = resultOf({
    accountBalances: { checking: 15000, mm: 30000 },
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
    cashEnteredOn: { checking: enteredOn, mm: enteredOn },
    holdingBalances: {},
    holdings: [],
    ledgers,
  });
  return { everyday: tierTargets.shortTerm, ledger: ledgerCash };
}

describe("getMonthLedgerFigures — each Bill payment counts once", () => {
  it.each([
    ["the current month", "2027-01", "2027-01-20", 1],
    ["the current month, once some have posted", "2027-01", "2027-01-31", 1],
    // January 25's payment is before the month but not yet posted: the
    // month's figures leave it out of the Ledger, so Long-term must not
    // take it out again.
    ["the next month, entered ahead", "2027-02", "2027-01-20", 1],
    ["a month that has ended", "2027-01", "2027-02-15", 1],
  ])("in %s", async (_name, month, today, paidBefore) => {
    const kept = await keptIn(month, today, "2027-01-20");
    expect(kept.everyday).toBe(2 + 4 + 8 + 16);
    expect(kept.everyday + kept.ledger).toBe(OPENING - paidBefore);
  });
});
