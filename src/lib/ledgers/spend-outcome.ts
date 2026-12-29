import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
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
  /** Its transactions dated by today, which its balance counts. */
  posted: BudgetLedgerTransaction[];
  /** Its transactions dated later, which count from their dates (#1157). */
  scheduled: BudgetLedgerTransaction[];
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

/**
 * What `ledger` holds on `day`, or today if that is later, with `extra`:
 * its posted transactions and the scheduled ones dated by then, as its
 * balance will show once the spend posts.
 */
function settledBy(
  { ledger, posted, scheduled }: SpendLedger,
  day: CalendarDay,
  extra: BudgetLedgerTransaction[] = [],
): LedgerBalanceResult {
  return calculateLedgerBalance({
    ledger,
    transactions: [
      ...posted,
      ...scheduled.filter((tx) => tx.date <= day),
      ...extra,
    ],
  });
}

/**
 * What a spend does before it is saved (#1217). The ledger is replayed as it
 * stands and again with the spend on its day (`calculateLedgerBalance`),
 * through that day or today if later, so a same-day deposit, a cash cap or a
 * back- or forward-dated spend count just as the balance will show them once
 * it posts. A Budget goes over by what the spend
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
  // A cleared date has no day to replay the spend on.
  if (ledger === undefined || spent === 0 || !isCalendarDay(date)) {
    return { belowZero: 0, budgetOver, fromInvested: 0 };
  }
  const before = settledBy(ledger, date);
  const after = settledBy(ledger, date, [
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

/**
 * An outcome that is only cash taken `belowZero` dollars below zero, as a
 * deposit's edit or delete has (#1264), for `SpendOutcomeNote` to say.
 */
export function belowZeroOutcome(belowZero: number): SpendOutcome {
  return { belowZero, budgetOver: 0, fromInvested: 0 };
}
