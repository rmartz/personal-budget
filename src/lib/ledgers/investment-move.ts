import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { cashCapOn, type LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import {
  balanceCents,
  groupLedgerDays,
  type LedgerBalanceResult,
  settleLedgerDay,
} from "@/lib/reconciliation/ledger-balance";
import { toCents } from "@/lib/reconciliation/to-cents";

/** Which way an investment move (#1137) goes. */
export type InvestmentMoveDirection = "toCash" | "toInvestments";

/** An investment move as the user enters it. */
export interface NewInvestmentMove {
  /** How much moves, positive. */
  amount: number;
  date: CalendarDay;
  description: string;
  direction: InvestmentMoveDirection;
}

/**
 * The most that can move `direction` on `date`: what the source holds when
 * the move settles (`settleLedgerDay`: the day's moves net against each other,
 * then a move back to cash settles before the day's deposits and expenses, a
 * move into investments after them), and no more
 * than leaves every later move the same way what it needs, future-dated ones
 * included. A move only lowers what its source holds later by at most its own
 * amount, so ordinary spending after it never limits it. Cash that is
 * overspent has nothing to move.
 */
export function investmentMoveLimit(
  ledger: LedgerCashCaps,
  transactions: BudgetLedgerTransaction[],
  date: CalendarDay,
  direction: InvestmentMoveDirection,
): number {
  const toCash = direction === "toCash";
  let balance: LedgerBalanceResult = { cashBalance: 0, investmentBalance: 0 };
  let limit: number | undefined;
  const keep = (amount: number) => {
    limit = limit === undefined ? amount : Math.min(limit, amount);
  };
  for (const day of groupLedgerDays(transactions)) {
    // A day with nothing on the move's own date: it settles on what the
    // ledger held at the end of the day before.
    if (limit === undefined && day.date > date) {
      keep(toCash ? balance.investmentBalance : balance.cashBalance);
    }
    // Moves back to cash settle first, from the day's opening investments,
    // what the day's starting balance brings in invested, and the day's moves
    // in, which they net against.
    if (toCash && day.date >= date && (day.date === date || day.movedOut > 0)) {
      keep(
        Math.max(0, balance.investmentBalance) +
          day.invested +
          day.movedIn -
          day.movedOut,
      );
    }
    balance = settleLedgerDay(
      balance,
      day.net,
      cashCapOn(ledger, day.date),
      day.invested,
      day.retained,
      day.movedIn,
      day.movedOut,
    );
    // Moves into investments settle last, from the cash the day left.
    if (!toCash && day.date >= date && (day.date === date || day.movedIn > 0)) {
      keep(balance.cashBalance);
    }
  }
  if (limit === undefined) {
    keep(toCash ? balance.investmentBalance : balance.cashBalance);
  }
  return Math.max(0, balanceCents(limit ?? 0));
}

/** Why a move can't be saved, or undefined when it can. */
export type InvestmentMoveProblem = "notPositive" | "tooMuch";

export function investmentMoveProblem(
  amount: number,
  limit: number,
): InvestmentMoveProblem | undefined {
  const cents = toCents(amount);
  if (!(cents > 0)) return "notPositive";
  if (cents > limit) return "tooMuch";
  return undefined;
}

/**
 * The signed change a move makes to the invested balance, as it is stored
 * (`investedChange`): positive into investments, negative back to cash.
 */
export function investedChangeFor({
  amount,
  direction,
}: Pick<NewInvestmentMove, "amount" | "direction">): number {
  const cents = toCents(amount);
  return direction === "toInvestments" ? cents : -cents;
}
