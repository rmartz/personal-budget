import { transactionsAfterPaymentEdit } from "@/lib/bills/payment-edit";
import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  type CheckedLedger,
  daysTakenBelowZero,
  deepestBelowZero,
} from "@/lib/ledgers/cash-below-zero";
import { orderKeyBetween } from "@/lib/ledgers/order-key";
import {
  calculateLedgerBalance,
  type LedgerBalanceResult,
} from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** The ledger a spend is checked against. */
export interface SpendLedger extends CheckedLedger {
  /**
   * The expense the spend replaces, when it edits one: `posted` and
   * `scheduled` leave it out.
   */
  edited?: EditedExpense;
}

export interface EditedExpense {
  /** The expense as it stands. */
  expense: BudgetLedgerTransaction;
  /**
   * The Budget or Bill it is spent from. A Bill's later payments can follow
   * its payment's new amount (`transactionsAfterPaymentEdit`).
   */
  budget?: BudgetLedgerSavingsGoal;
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
   * How far below zero the spend takes the Ledger's cash, on the deepest day
   * that counts (`spendBelowZero`); zero otherwise.
   */
  belowZero: number;
  /** How far over its Budget the spend takes it, counting any overspend. */
  budgetOver: number;
  /**
   * How much less the Ledger ends up holding invested because of it; zero
   * when it takes cash below zero as well, past what Investments cover.
   */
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
 * How far below zero `spend` takes the ledger's cash (#1298), on the deepest
 * day that counts. Its own day, or today if later, counts whenever the spend
 * takes it lower. A later day counts only if the spend takes it from zero or
 * above to below zero: with Bills written ahead, a ledger can often be short
 * before its next deposit, which no small expense should be blamed for. An
 * edit is compared with the ledger as it stands, the saved expense included,
 * and an edited Bill payment brings the later payments that follow it to its
 * amount, as its save does.
 */
function spendBelowZero(
  { edited, ledger, posted, postedThrough, scheduled }: SpendLedger,
  spend: BudgetLedgerTransaction,
): number {
  const others = [...posted, ...scheduled];
  const ownDay = spend.date > postedThrough ? spend.date : postedThrough;
  const days = daysTakenBelowZero({
    after: [
      ...(edited === undefined
        ? others
        : transactionsAfterPaymentEdit(
            others,
            edited.expense,
            edited.budget,
            spend,
            postedThrough,
          )),
      spend,
    ],
    before: edited === undefined ? others : [...others, edited.expense],
    ledger,
    postedThrough,
  });
  return deepestBelowZero(
    days.filter(({ before, day }) => day === ownDay || before >= 0),
  );
}

/**
 * What a spend does before it is saved (#1217). Cash is checked on every day
 * from today on, so a later scheduled spend it leaves short counts
 * (`spendBelowZero`).
 *
 * What it takes from Investments is the spend's own: the ledger is replayed
 * without it and with it on its day (`calculateLedgerBalance`), through that
 * day or today if later, so a same-day deposit, a cash cap or a back- or
 * forward-dated spend count just as the balance will show them once it
 * posts. A Budget goes over by what the spend takes past what it has
 * available. Worked in whole cents.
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
  const spend: BudgetLedgerTransaction = {
    amount: spent / 100,
    createdAt: new Date(0),
    date,
    description: "",
    id: "",
    ledgerId: "",
    order: orderKeyBetween(),
    type: BudgetLedgerTransactionType.Expense,
  };
  const before = settledBy(ledger, date);
  const after = settledBy(ledger, date, [spend]);
  const cashAfter = dollarsToWholeCents(after.cashBalance);
  return {
    belowZero: spendBelowZero(ledger, spend),
    budgetOver,
    // Cash that was already negative and goes no lower is not this spend's:
    // Investments covered all of it.
    fromInvested:
      cashAfter < 0 && cashAfter < dollarsToWholeCents(before.cashBalance)
        ? 0
        : Math.max(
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
