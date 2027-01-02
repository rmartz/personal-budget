import { vi } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { keptInvestments } from "@/lib/reconciliation/kept-investments";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { countsOnEntryDay } from "@/lib/reconciliation/ledgers-in-month";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllTransactions } from "@/server/data/transactions";

// The specs that use these mock the data modules themselves.

const { Deposit, Expense } = BudgetLedgerTransactionType;

export function makeTransaction(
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

/** A Bill's payment, held until it counts as paid. */
export const makeBill = (amount: number, date: string, billId = "rent") =>
  makeTransaction(Expense, amount, date, {
    billDueOn: date,
    goalId: billId,
    id: `${billId}_${date}`,
  });

/** $5,000 put into the Ledger the month before. */
export const opening = makeTransaction(Deposit, 5000, "2026-11-01");

type LedgerRecord = Awaited<ReturnType<typeof listLedgerRecords>>[number];

/** Stores a Ledger, "home", and any `others`, with `transactions`. */
export function store(
  transactions: BudgetLedgerTransaction[],
  cashCap?: number,
  others: LedgerRecord[] = [],
) {
  vi.mocked(listLedgerRecords).mockResolvedValue([
    { cashCap, id: "home", name: "Home" },
    ...others,
  ]);
  vi.mocked(listAllTransactions).mockResolvedValue(transactions);
}

export interface Plan {
  /** A buy recorded after the balances, which `holdings` includes. */
  bought?: number;
  /** When the balances were entered. */
  enteredAt?: string;
  entered?: { checking: number; mm: number };
  holdings?: number;
  posture?: Posture;
  /** What the Everyday account always keeps. */
  reserve?: number;
  month?: string;
  /** What the Holdings were worth on earlier days, by day (#1432). */
  earlierHoldings?: Record<string, number>;
  /** The payments marked paid, by transaction id (#1352). */
  paid?: string[];
  today: string;
}

/** The month's whole result, viewed on `today`. */
export async function planOf({
  bought = 0,
  entered = { checking: 2000, mm: 3000 },
  earlierHoldings = {},
  enteredAt = "2026-12-01",
  holdings = 0,
  month = "2026-12",
  paid = [],
  posture = Posture.Balanced,
  reserve = 0,
  today,
}: Plan) {
  const bounds = monthBounds(month);
  if (!bounds) throw new Error(`Not a month: ${month}`);
  const inMonth = await getMonthLedgerFigures("uid-1", bounds, today);
  const at = new Date(`${enteredAt}T12:00:00.000Z`);
  const counts = countsOnEntryDay(inMonth, enteredAt);
  return resultOf({
    alreadyInvestedThisMonth: bought,
    recordedTradesThisMonth:
      bought === 0
        ? []
        : [
            {
              amount: bought,
              createdAt: new Date(`${today}T18:00:00.000Z`),
              date: today,
              holdingId: "index",
            },
          ],
    accountBalances: entered,
    accounts: [
      {
        id: "checking",
        name: "Checking",
        targetFloat: reserve,
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "mm",
        name: "Money market",
        tier: ReconciliationAccountTier.LongTerm,
      },
    ],
    billPayments: inMonth.billPayments,
    cashEnteredAt: { checking: at, mm: at },
    cashEnteredOn: { checking: enteredAt, mm: enteredAt },
    holdingBalances: { index: holdings },
    holdings: [{ id: "index", targetPercent: 100 }],
    ...counts,
    keptInvestments: keptInvestments({
      holdingIds: ["index"],
      ledgerMonths: counts.earlierMonths,
      month,
      postedThrough: today,
      posture,
      trades: [],
      values: Object.entries(earlierHoldings).map(([date, value]) => ({
        date,
        holdingId: "index",
        id: `${date}_index`,
        recordedAt: new Date(`${date}T12:00:00.000Z`),
        value,
      })),
    }),
    paidBillPayments: Object.fromEntries(paid.map((id) => [id, true as const])),
    posture,
  });
}
