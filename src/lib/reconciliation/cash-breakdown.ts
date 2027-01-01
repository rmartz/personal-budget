import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * How the cash in the accounts splits, as rows that add up:
 * `accountCash ∓ trade − expensesAndReserves = freeCash`, where a buy is
 * subtracted and a sale added, and then `freeCash − ledgerCash = remainder`:
 * the free cash compared with what the ledgers hold.
 */
export interface CashBreakdown {
  /**
   * Every cash account's balance before the recommended trade: as entered,
   * after the recorded trades it doesn't include yet (#1210).
   */
  accountCash: number;
  /**
   * The short-term and reserve targets plus the long-term accounts' reserves
   * (their floats), as they stand after the trade.
   */
  expensesAndReserves: number;
  /**
   * `expensesAndReserves` split into the accounts' reserves (their floats) and
   * the expenses (Bills and card balances), which add up to it. Absent from a
   * month closed before accounts had targets, which shows the one figure.
   * `byKind` splits the expenses in turn, and adds up to them: absent when a
   * closed month can't tell its cards from its Bills.
   */
  expensesSplit?: {
    byKind?: { bills: number; cards: number };
    expenses: number;
    reserves: number;
  };
  /**
   * What the accounts hold beyond the trade, Bills, cards and reserves;
   * negative in a gap month. Not the `freeCash` that `recommendTrade` takes and a closed
   * month stores, which is before the trade and after ledger cash.
   */
  freeCash: number;
  ledgerCash: number;
  /**
   * The Ledgers' money not invested (#1368), which comes out of the remainder.
   * Absent when there is none.
   */
  notInvested?: number;
  /**
   * What is left: the cash the Ledgers don't hold as cash, all of it
   * `unallocated` unless some is `scheduled` or `notInvested`, or the cash
   * gap as a positive amount when the rows above need more than there is. Zero
   * is unallocated.
   */
  remainder: { amount: number; kind: "gap" | "unallocated" };
  /**
   * What is scheduled for the Ledgers (#1359), which comes out of the
   * remainder, and the part of it the cash doesn't cover. Absent when
   * nothing is scheduled.
   */
  scheduled?: { amount: number; notCovered: number };
  /** Absent when there is no trade. */
  trade?: { amount: number; kind: "buy" | "sell" };
  /** What of the remainder is unallocated: never below zero, zero in a gap. */
  unallocated: number;
}

/**
 * Splits a reconciliation's cash into rows that add up to the cent. Every
 * figure comes from what a saved month already stores, so older months need no
 * new field.
 *
 * The long-term target is never below its minimum (floats plus ledger cash),
 * and the cash no Ledger holds is what it holds beyond that minimum, so the
 * floats are `tierTargets.longTerm − outsideLedgers − ledgerCash`. That cash is
 * `unallocatedCash` plus the Ledgers' money not invested (#1368) and what of
 * the scheduled deposits it covers (#1359). The
 * remainder is then that cash when there is no gap and `cashGap` when there is
 * one.
 *
 * `forCards` is the part of the expenses held for cards (`heldForCards`). The
 * Bills are the rest, so the two always add up to what the targets count.
 */
export function cashBreakdown(
  result: ReconciliationResult,
  forCards?: number,
): CashBreakdown {
  const { cashBalances, tierTargets } = result;
  // Whole cents, so the rows add up exactly.
  const accountCash =
    dollarsToWholeCents(cashBalances.shortTerm) +
    dollarsToWholeCents(cashBalances.reserve) +
    dollarsToWholeCents(cashBalances.longTerm) -
    (result.recordedSettlements ?? []).reduce(
      (sum, { amount }) => sum + dollarsToWholeCents(amount),
      0,
    );
  const trade = dollarsToWholeCents(result.recommendedInvestment);
  const ledgerCash = dollarsToWholeCents(result.ledgerCash);
  const scheduled = result.scheduledDeposits;
  const unallocated = dollarsToWholeCents(result.unallocatedCash);
  const notInvested = dollarsToWholeCents(result.trade?.notInvested ?? 0);
  const outsideLedgers =
    unallocated +
    notInvested +
    (scheduled === undefined
      ? 0
      : dollarsToWholeCents(scheduled.amount) -
        dollarsToWholeCents(scheduled.notCovered));
  const longTermFloats =
    dollarsToWholeCents(tierTargets.longTerm) - outsideLedgers - ledgerCash;
  const expensesAndReserves =
    dollarsToWholeCents(tierTargets.shortTerm) +
    dollarsToWholeCents(tierTargets.reserve) +
    longTermFloats;
  const reserves = result.accountTargets?.reduce(
    (sum, account) => sum + dollarsToWholeCents(account.float),
    0,
  );
  const expenses = expensesAndReserves - (reserves ?? 0);
  const cards =
    forCards === undefined ? undefined : dollarsToWholeCents(forCards);
  const freeCash = accountCash - trade - expensesAndReserves;
  const remainder = freeCash - ledgerCash;

  return {
    accountCash: accountCash / 100,
    expensesAndReserves: expensesAndReserves / 100,
    ...(reserves !== undefined && {
      expensesSplit: {
        ...(cards !== undefined && {
          byKind: { bills: (expenses - cards) / 100, cards: cards / 100 },
        }),
        expenses: expenses / 100,
        reserves: reserves / 100,
      },
    }),
    freeCash: freeCash / 100,
    ledgerCash: ledgerCash / 100,
    ...(notInvested > 0 && { notInvested: notInvested / 100 }),
    remainder: {
      amount: Math.abs(remainder) / 100,
      kind: remainder < 0 ? "gap" : "unallocated",
    },
    ...(scheduled !== undefined && { scheduled }),
    ...(trade !== 0 && {
      trade: {
        amount: Math.abs(trade) / 100,
        kind: trade > 0 ? "buy" : "sell",
      },
    }),
    unallocated: unallocated / 100,
  };
}
