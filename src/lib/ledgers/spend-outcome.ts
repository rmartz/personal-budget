import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { orderKeyBetween } from "@/lib/ledgers/order-key";
import {
  calculateLedgerBalance,
  type LedgerBalanceResult,
} from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** A ledger as the balance replay reads it: its caps and its transactions. */
export interface SpendLedger {
  ledger: LedgerCashCaps;
  /** Every transaction it knows of, scheduled ones included. */
  transactions: BudgetLedgerTransaction[];
}

export interface SpendOutcomeInput {
  /** What is being spent; blank, zero or less spends nothing. */
  amount: number;
  /** The day it is spent on. */
  date: CalendarDay;
  /** The ledger it is spent from; leave it out while it isn't read whole. */
  ledger?: SpendLedger;
  /**
   * What the Budget it is spent from has available in the month it is spent
   * (negative once it is already over), or undefined for no Budget.
   */
  budgetAvailable?: number;
}

export interface SpendOutcome {
  /**
   * How far below zero the Ledger's cash ends when the spend takes it lower
   * and below zero; zero otherwise.
   */
  belowZero: number;
  /** How far over its Budget the spend takes it, counting any overspend. */
  budgetOver: number;
  /** How much less the Ledger ends up holding invested because of it. */
  fromInvested: number;
}

/** What `ledger` holds once all of its transactions, and `extra`, settle. */
function settled(
  { ledger, transactions }: SpendLedger,
  extra: BudgetLedgerTransaction[] = [],
): LedgerBalanceResult {
  return calculateLedgerBalance({
    ledger,
    transactions: [...transactions, ...extra],
  });
}

/**
 * What a spend does before it is saved (#1217). The ledger is replayed as it
 * stands and again with the spend on its day (`calculateLedgerBalance`), so
 * a same-day deposit, a cash cap or a back- or forward-dated spend count
 * just as they will once it is saved. A Budget goes over by what the spend
 * takes past what it has available. Worked in whole cents.
 */
export function spendOutcome({
  amount,
  date,
  ledger,
  budgetAvailable,
}: SpendOutcomeInput): SpendOutcome {
  const spent = Math.max(0, dollarsToWholeCents(amount) || 0);
  const budgetOver =
    budgetAvailable === undefined || spent === 0
      ? 0
      : Math.max(0, spent - dollarsToWholeCents(budgetAvailable)) / 100;
  if (ledger === undefined || spent === 0) {
    return { belowZero: 0, budgetOver, fromInvested: 0 };
  }
  const before = settled(ledger);
  const after = settled(ledger, [
    {
      amount: spent / 100,
      createdAt: new Date(0),
      date,
      description: "",
      id: "",
      ledgerId: "",
      order: orderKeyBetween(),
      type: BudgetLedgerTransactionType.Expense,
    },
  ]);
  const cashBefore = dollarsToWholeCents(before.cashBalance);
  const cashAfter = dollarsToWholeCents(after.cashBalance);
  return {
    belowZero: cashAfter < 0 && cashAfter < cashBefore ? -cashAfter / 100 : 0,
    budgetOver,
    fromInvested:
      Math.max(
        0,
        dollarsToWholeCents(before.investmentBalance) -
          dollarsToWholeCents(after.investmentBalance),
      ) / 100,
  };
}

/** Whether a spend does anything a form should say before it is saved. */
export function spendNeedsNote({
  belowZero,
  budgetOver,
  fromInvested,
}: SpendOutcome): boolean {
  return belowZero > 0 || budgetOver > 0 || fromInvested > 0;
}
