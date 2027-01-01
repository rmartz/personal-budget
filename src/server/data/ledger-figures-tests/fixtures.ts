import { vi } from "vitest";

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import {
  countsOnEntryDay,
  oldestEntryDay,
} from "@/lib/reconciliation/ledgers-in-month";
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
  /** When the money market's was, if on another day. */
  mmEnteredAt?: string;
  posture?: Posture;
  /** The balance of "bills", a second Everyday account that isn't Primary. */
  otherEveryday?: number;
  /** What the Everyday account always keeps. */
  reserve?: number;
  month?: string;
  /** The payments marked paid, by transaction id (#1352). */
  paid?: string[];
  /** The day they were marked paid, from "checking". Absent for an older mark. */
  paidOn?: string;
  today: string;
}

/** The month's whole result, viewed on `today`. */
export async function planOf({
  bought = 0,
  entered = { checking: 2000, mm: 3000 },
  enteredAt = "2026-12-01",
  holdings = 0,
  mmEnteredAt = enteredAt,
  month = "2026-12",
  paid = [],
  paidOn,
  otherEveryday,
  posture = Posture.Balanced,
  reserve = 0,
  today,
}: Plan) {
  const bounds = monthBounds(month);
  if (!bounds) throw new Error(`Not a month: ${month}`);
  const inMonth = await getMonthLedgerFigures("uid-1", bounds, today);
  const noonOn = (day: string) => new Date(`${day}T12:00:00.000Z`);
  const accountBalances = {
    ...entered,
    ...(otherEveryday !== undefined && { bills: otherEveryday }),
  };
  const cashEnteredOn = {
    bills: enteredAt,
    checking: enteredAt,
    mm: mmEnteredAt,
  };
  const accounts = [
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
    ...(otherEveryday !== undefined
      ? [
          {
            id: "bills",
            name: "Bills",
            tier: ReconciliationAccountTier.ShortTerm,
          },
        ]
      : []),
  ];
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
    accountBalances,
    accounts,
    chosenPrimaryAccountId: "checking",
    billPayments: inMonth.billPayments,
    nearbyBillPayments: inMonth.nearbyBillPayments,
    cashEnteredAt: {
      bills: noonOn(enteredAt),
      checking: noonOn(enteredAt),
      mm: noonOn(mmEnteredAt),
    },
    cashEnteredOn,
    holdingBalances: { index: holdings },
    holdings: [{ id: "index", targetPercent: 100 }],
    ...countsOnEntryDay(
      inMonth,
      oldestEntryDay({ accountBalances, accounts, cashEnteredOn }),
    ),
    paidBillPayments: Object.fromEntries(
      paid.map((id) => [
        id,
        paidOn === undefined
          ? (true as const)
          : { accountId: "checking", paidOn },
      ]),
    ),
    posture,
  });
}
