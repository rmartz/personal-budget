import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  BudgetLedgerTransactionType,
  investedChangeOf,
  startingCashOf,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { cashCapOn, type LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";
import { applyDepositSplit } from "@/lib/reconciliation/deposit-split";
import { applyExpenseDeduction } from "@/lib/reconciliation/expense-deduction";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface LedgerBalanceInput {
  /** The ledger's cash caps; each day settles with the cap in force on it. */
  ledger: LedgerCashCaps;
  startingCashBalance?: number;
  startingInvestmentBalance?: number;
  transactions: BudgetLedgerTransaction[];
}

export interface LedgerBalanceResult {
  cashBalance: number;
  investmentBalance: number;
}

/** One calendar day of a ledger's transactions. */
export interface LedgerDay {
  date: CalendarDay;
  /** The day's deposits minus its expenses, to the cent. */
  net: number;
  /**
   * The part of `net` that came in already invested: a starting balance's
   * invested part (`startingInvestedOf`, #849), to the cent.
   */
  invested: number;
  /**
   * The part of `net` that is cash the ledger already held: a starting
   * balance's cash part (`startingCashOf`). It stays cash even above the cash
   * cap (#1136), to the cent.
   */
  retained: number;
  /**
   * What the day's investment moves (#1137) put into investments, to the
   * cent. Moves shift money only between cash and investments, so they are no
   * part of `net`.
   */
  movedIn: number;
  /** What the day's investment moves took back out to cash, to the cent. */
  movedOut: number;
  /** The day's transactions, in `compareLedgerTransactions` order. */
  transactions: BudgetLedgerTransaction[];
}

/**
 * Groups a ledger's transactions by calendar day, days in order. Balances
 * settle once per day on the day's net, so the order of transactions within a
 * day never changes a balance; it only orders the rows shown.
 */
export function groupLedgerDays(
  transactions: BudgetLedgerTransaction[],
): LedgerDay[] {
  const days: LedgerDay[] = [];
  for (const tx of [...transactions].sort(compareLedgerTransactions)) {
    const signed =
      tx.type === BudgetLedgerTransactionType.Deposit ? tx.amount : -tx.amount;
    const invested = startingInvestedOf(tx);
    const retained = startingCashOf(tx);
    const moved = investedChangeOf(tx);
    const movedIn = Math.max(0, moved);
    const movedOut = Math.max(0, -moved);
    const day = days.at(-1);
    if (day?.date === tx.date) {
      day.net = toCents(day.net + signed);
      day.invested = toCents(day.invested + invested);
      day.retained = toCents(day.retained + retained);
      day.movedIn = toCents(day.movedIn + movedIn);
      day.movedOut = toCents(day.movedOut + movedOut);
      day.transactions.push(tx);
    } else {
      days.push({
        date: tx.date,
        invested: toCents(invested),
        movedIn,
        movedOut,
        net: toCents(signed),
        retained: toCents(retained),
        transactions: [tx],
      });
    }
  }
  return days;
}

/**
 * Rounds to whole cents and turns -0 into 0, so float dust left by spending
 * exactly what was deposited never reads as overspent (or as "-$0.00").
 */
export function balanceCents(amount: number): number {
  return toCents(amount) || 0;
}

/**
 * Settles one day's net on a ledger's cash and investment balances, each
 * rounded to whole cents, with `cashCap` the cap in force that day
 * (`cashCapOn`). A positive net is deposited (repaying overspent cash,
 * filling cash to the cap, overflowing to investment); a negative net is
 * spent (from cash, then investment, then overspending cash); zero changes
 * nothing. The part of it that came in already invested (`invested`, a
 * starting balance's, #849) goes straight to investment, past the cap,
 * except what cash is still overspent once the rest of the day has settled:
 * that much repays it, as any deposit repays overspent cash first.
 *
 * The part of it that is cash the ledger already held (`retained`, a
 * starting balance's cash part) is added to cash as it is, before the rest of
 * the day, even past the cap (#1136): it is no buy. Later deposits find cash
 * at or above the cap and go to investment, and spending draws that cash
 * down; it is never rebuilt above the cap. A lowered cap likewise leaves the
 * cash already held alone, since only deposits are split at the cap.
 *
 * `retained` is negative for a ledger that starts owing money (#1155): its
 * cash starts below zero, and later deposits repay it before any reaches
 * investment. The starting invested part never covers that deficit, since
 * the user said the ledger starts with both.
 *
 * The day's investment moves (#1137) shift money between cash and
 * investments, whatever the cap. Moves in (`movedIn`) and back (`movedOut`)
 * on one day net against each other first. What moves back to cash altogether
 * settles first, so the cash it raises pays the day's spending; what moves
 * into investments altogether settles last, so the day's deposits can fund it.
 * A move back can take cash above the cap, where it stays, as a starting
 * balance's does. A move always moves all of its amount, even more than its
 * source holds then: the source then goes below zero, which the app shows as
 * a negative balance, the one state it warns about. A move back draws first
 * on what the ledger already held invested, then on the day's starting
 * balance's invested part (money it already had, so a move on a ledger's
 * first day can use it), and only past both takes investments below zero.
 */
export function settleLedgerDay(
  balance: LedgerBalanceResult,
  net: number,
  cashCap: number | undefined,
  invested = 0,
  retained = 0,
  movedIn = 0,
  movedOut = 0,
): LedgerBalanceResult {
  // The day's moves net against each other: only what they move altogether
  // settles, back to cash first or into investments last.
  const netMoved = movedIn - movedOut;
  const opening = Math.max(0, balance.investmentBalance);
  const sold = Math.max(0, -netMoved);
  // What the day's starting balance brings in invested is sold before it
  // lands, once what the ledger already held invested has run out.
  const soldFromStarting = Math.min(invested, Math.max(0, sold - opening));
  const before =
    sold === 0
      ? balance
      : {
          cashBalance: balanceCents(balance.cashBalance + sold),
          investmentBalance: balanceCents(
            balance.investmentBalance - (sold - soldFromStarting),
          ),
        };
  const settled = settleDayNet(
    before,
    net,
    cashCap,
    invested,
    retained,
    soldFromStarting,
  );
  const bought = Math.max(0, netMoved);
  if (bought === 0) return settled;
  return {
    cashBalance: balanceCents(settled.cashBalance - bought),
    investmentBalance: balanceCents(settled.investmentBalance + bought),
  };
}

/**
 * `settleLedgerDay` before the day's investment moves. `soldFromStarting` is
 * the part of `invested` a move back to cash already took, so it never reaches
 * investment.
 */
function settleDayNet(
  balance: LedgerBalanceResult,
  net: number,
  cashCap: number | undefined,
  invested: number,
  retained: number,
  soldFromStarting: number,
): LedgerBalanceResult {
  if (net === 0 && invested === 0 && retained === 0) return balance;
  const rest = net - invested - retained;
  const investedLeft = invested - soldFromStarting;
  const held = { ...balance, cashBalance: balance.cashBalance + retained };
  const settled =
    rest >= 0
      ? applyDepositSplit({ ...held, cashCap, depositAmount: rest })
      : applyExpenseDeduction({ ...held, expenseAmount: -rest });
  // The day's own cash repays overspending first; the invested part covers
  // only what is still overspent after it.
  const startingDeficit = Math.max(0, -retained);
  const repaid = Math.min(
    Math.max(0, -settled.cashBalance - startingDeficit),
    investedLeft,
  );
  return {
    cashBalance: balanceCents(settled.cashBalance + repaid),
    investmentBalance: balanceCents(
      settled.investmentBalance + investedLeft - repaid,
    ),
  };
}

/**
 * How far a ledger is overspent: the amount its cash is below zero, to the
 * cent, or 0 when it is not overspent.
 */
export function overspentAmount(cashBalance: number): number {
  return Math.max(0, -balanceCents(cashBalance));
}

/** Whether a ledger's cash is below zero, to the cent. */
export function isOverspent(cashBalance: number): boolean {
  return overspentAmount(cashBalance) > 0;
}

/**
 * Whether a ledger's invested balance is below zero, to the cent: a move back
 * to cash (#1137) took more than it held. Shown as negative, like overspent
 * cash.
 */
export function isInvestmentNegative(investmentBalance: number): boolean {
  return balanceCents(investmentBalance) < 0;
}

/**
 * Computes the cash and investment balance of a ledger by settling its
 * transactions one calendar day at a time (`groupLedgerDays`,
 * `settleLedgerDay`). Every transaction passed in counts, including any dated
 * after today.
 *
 * A day that nets positive repays any negative cash, then fills the cash
 * portion up to the cash cap in force that day (`cashCapOn`); any amount above
 * the cap overflows into the investment portion, so changing the cap re-splits
 * only the days from the change on. A starting balance's cash is cash the
 * ledger already held, and stays cash even above the cap (#1136). A day that nets negative deducts from cash
 * first, then from investment; whatever is left makes the cash balance
 * negative. So a same-day deposit funds a same-day expense whatever order
 * they were entered in. The investment balance never goes below zero.
 * Nothing is clamped, so the total always equals deposits minus expenses.
 *
 * @param startingCashBalance - Initial cash balance before settling
 *   transactions. Defaults to 0. Pass a non-zero value to continue from an
 *   arbitrary balance, e.g. when chaining multi-period calculations.
 * @param startingInvestmentBalance - Initial investment balance before
 *   settling transactions. Defaults to 0. Pass a non-zero value to continue
 *   from an arbitrary balance, e.g. when chaining multi-period calculations.
 */
export function calculateLedgerBalance({
  ledger,
  startingCashBalance = 0,
  startingInvestmentBalance = 0,
  transactions,
}: LedgerBalanceInput): LedgerBalanceResult {
  return groupLedgerDays(transactions).reduce<LedgerBalanceResult>(
    (balance, day) =>
      settleLedgerDay(
        balance,
        day.net,
        cashCapOn(ledger, day.date),
        day.invested,
        day.retained,
        day.movedIn,
        day.movedOut,
      ),
    {
      cashBalance: startingCashBalance,
      investmentBalance: startingInvestmentBalance,
    },
  );
}
