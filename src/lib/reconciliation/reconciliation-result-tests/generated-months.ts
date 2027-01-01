import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { keptInvestments } from "@/lib/reconciliation/kept-investments";
import { ledgerCounts } from "@/lib/reconciliation/ledger-counts";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { withNetTraded } from "@/lib/reconciliation/net-traded";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

const { Deposit, Expense } = BudgetLedgerTransactionType;

/** What a sample user does with each month's recommended trade. */
export type Habit = "forgetsToRecord" | "ignores" | "records";

export interface Life {
  /** Also plans each month with other scheduled deposits (`sales`). */
  deposits?: boolean;
  habit: Habit;
  /** How far the market can move a month, as a share of the Holdings. */
  market: number;
  posture: Posture;
  seed: number;
  /** The first month, from 1, in which the market no longer moves. */
  stillFrom?: number;
}

export interface LivedMonth {
  /** What the Ledgers have invested once the month's trades are made. */
  ledgersInvested: number;
  /** What the Holdings really are worth once the recommended trade is made. */
  realHoldings: number;
  result: ReconciliationResult;
  /**
   * What the month would sell with no scheduled deposit, with one before or
   * after the Bill, and with the one after it doubled.
   */
  sales?: Record<"early" | "late" | "none" | "raised", number>;
  /** What is still recommended once the month's trade is made and recorded. */
  tradeLeft: number;
  /** The same after an unplanned expense, and the trade it then leads to. */
  tradeLeftAfterExpense: number;
}

const saleOf = ({ recommendedInvestment }: ReconciliationResult) =>
  Math.max(0, toCents(-recommendedInvestment));

/** Repeatable random numbers from 0 to 1 (mulberry32). */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lives through 2027's first eight months: on each 1st the user enters
 * balances, makes the recommended trade by `habit` and comes back a month later.
 * Two Ledgers with a cash cap get deposits, some after the balances, and pay a
 * Bill and expenses, often from what they have invested and some of them
 * unplanned, after the trade.
 */
export function liveThrough({
  deposits = false,
  habit,
  market,
  posture,
  seed,
  stillFrom = Infinity,
}: Life): LivedMonth[] {
  const random = randomFrom(seed);
  const upTo = (max: number) => Math.round(random() * max);
  const ledgers = [
    { cashCap: 200 + upTo(800), id: "home", name: "Home" },
    { cashCap: 200 + upTo(800), id: "travel", name: "Travel" },
  ];
  const transactions: BudgetLedgerTransaction[] = [];
  const add = (
    type: BudgetLedgerTransactionType,
    amount: number,
    date: string,
    bill?: string,
  ) => {
    const tx: BudgetLedgerTransaction = {
      amount,
      createdAt: new Date(`${date}T12:00:00.000Z`),
      date,
      description: "Sample",
      id: `tx-${String(transactions.length)}`,
      ledgerId: bill ?? (random() < 0.5 ? "home" : "travel"),
      order: "V",
      type,
      ...(bill !== undefined && { billDueOn: date, goalId: "rent" }),
    };
    transactions.push(tx);
    return tx;
  };
  const trades: InvestmentTrade[] = [];
  const values: HoldingValue[] = [];
  const opening = 1000 + upTo(4000);
  const { ledgerId } = add(Deposit, opening, "2026-12-01");
  const cap = ledgers.find(({ id }) => id === ledgerId)?.cashCap ?? 0;
  let holdings = opening - cap;
  // What the Ledger keeps, plus cash of its own or, now and then, too little.
  let cash = opening - holdings + upTo(2000) - upTo(300);
  const months: LivedMonth[] = [];
  for (let m = 1; m <= 8; m += 1) {
    const month = `2027-0${String(m)}`;
    const today = `${month}-01`;
    const deposit = upTo(1500);
    add(Deposit, deposit, today);
    const expense = upTo(900);
    add(Expense, expense, today);
    cash += deposit - expense + upTo(400) - upTo(400);
    const due = add(Expense, upTo(1800), `${month}-10`, "home");
    const later = random() < 0.4 ? upTo(900) : 0;
    if (later > 0) add(Deposit, later, `${month}-15`);
    const enteredAt = new Date(`${today}T12:00:00.000Z`);
    values.push({
      date: today,
      holdingId: "index",
      id: `${today}_index`,
      recordedAt: enteredAt,
      value: holdings,
    });
    const bounds = monthBounds(month);
    if (!bounds) throw new Error(`Not a month: ${month}`);
    const planWith = (
      counted: BudgetLedgerTransaction[],
      made: InvestmentTrade[] = trades,
    ) => {
      const counts = ledgerCounts({
        billPaymentIds: new Set([due.id]),
        bounds,
        ledgers,
        postedThrough: today,
        transactions: counted,
      });
      const { result } = calculateReconciliation({
        ...withNetTraded(
          {
            accountBalances: { mm: cash },
            alreadyInvestedThisMonth: 0,
            cardBalances: {},
            holdingBalances: { index: holdings },
          },
          month,
          made,
          {
            cash: { mm: enteredAt },
            cashDays: { mm: today },
            holdings: { index: enteredAt },
          },
        ),
        ...counts,
        accounts: [
          {
            id: "mm",
            name: "Money market",
            tier: ReconciliationAccountTier.LongTerm,
          },
        ],
        billPayments: [
          makeBillPayment({ amount: due.amount, date: due.date, id: due.id }),
        ],
        cards: [],
        holdings: [{ id: "index", targetPercent: 100 }],
        keptInvestments: keptInvestments({
          holdingIds: ["index"],
          ledgerMonths: counts.earlierMonths,
          month,
          postedThrough: today,
          posture,
          trades: made,
          values,
        }),
        posture,
      });
      if (!result) throw new Error("Expected a complete reconciliation");
      return { counts, result };
    };
    const { counts, result } = planWith(transactions);
    // The same month with one scheduled deposit in place of its own, or none.
    const unscheduled = transactions.filter(
      (tx) => tx.date <= today || tx.id === due.id,
    );
    const ledgerId = random() < 0.5 ? "home" : "travel";
    const amount = upTo(2000);
    const saleWith = (deposited: number, day: string) =>
      saleOf(
        planWith([
          ...unscheduled,
          {
            amount: deposited,
            createdAt: enteredAt,
            date: `${month}-${day}`,
            description: "Sample",
            id: "scheduled",
            ledgerId,
            order: "V",
            type: Deposit,
          },
        ]).result,
      );
    const trade = result.recommendedInvestment;
    const record: InvestmentTrade = {
      amount: Math.abs(trade),
      createdAt: new Date(`${today}T18:00:00.000Z`),
      date: today,
      holdingId: "index",
      id: `trade-${month}`,
      kind: trade > 0 ? "buy" : "sell",
    };
    const made = trade === 0 ? trades : [...trades, record];
    const withExpense: BudgetLedgerTransaction[] = [
      ...transactions,
      {
        amount: 900,
        createdAt: enteredAt,
        date: today,
        description: "Sample",
        id: "unplanned",
        ledgerId,
        order: "V",
        type: Expense,
      },
    ];
    const next = planWith(withExpense, made).result.recommendedInvestment;
    const nextRecord: InvestmentTrade = {
      ...record,
      amount: Math.abs(next),
      id: `next-${month}`,
      kind: next > 0 ? "buy" : "sell",
    };
    months.push({
      ledgersInvested: toCents(
        counts.ledgers.reduce((sum, l) => sum + l.investmentBalance, 0),
      ),
      realHoldings: toCents(holdings + trade),
      result,
      ...(deposits && {
        sales: {
          early: saleWith(amount, "05"),
          late: saleWith(amount, "20"),
          none: saleOf(planWith(unscheduled).result),
          raised: saleWith(amount * 2, "20"),
        },
      }),
      tradeLeft:
        trade === 0
          ? 0
          : planWith(transactions, made).result.recommendedInvestment,
      tradeLeftAfterExpense:
        next === 0
          ? 0
          : planWith(withExpense, [...made, nextRecord]).result
              .recommendedInvestment,
    });
    if (habit !== "ignores") {
      holdings += trade;
      cash -= trade;
      if (habit === "records" && trade !== 0) {
        trades.push(record);
      }
    }
    // Not after a trade that wasn't recorded: a buy the app can't know of looks
    // like a gain once an expense takes its place.
    const unplanned =
      random() < 0.3 && habit !== "forgetsToRecord" ? upTo(600) : 0;
    if (unplanned > 0) add(Expense, unplanned, `${month}-20`);
    cash = toCents(cash - due.amount + later - unplanned);
    const moved = (random() * 2 - 1) * market;
    if (m < stillFrom) holdings = toCents(holdings * (1 + moved));
  }
  return months;
}
