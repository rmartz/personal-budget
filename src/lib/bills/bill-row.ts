/**
 * What a Bill's row on a Ledger's page shows (#1291, design sections 4a and
 * 6), from its replayed funding and the Ledger's transactions, scheduled ones
 * included.
 */
import {
  editedUpcomingPayments,
  upcomingPayments,
} from "@/lib/bills/bill-edit";
import { isPaymentOf } from "@/lib/bills/payment-of";
import { type PaidDueDay, paidDueDays } from "@/lib/budgets/bill-payments";
import { budgetSpentAmounts } from "@/lib/budgets/budget-figures";
import { changesOf, projectionStart } from "@/lib/budgets/cadence-allowance";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BudgetLedgerSavingsGoal,
  FundedBudget,
} from "@/lib/firebase/schema/savings-goals";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { postedTransactions } from "@/lib/ledgers/scheduled";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type { MonthChanges } from "@/lib/schedule";

/** A Bill's next payment: the first one that hasn't posted yet. */
export interface BillPayment {
  amount: number;
  dueOn: CalendarDay;
  /** Its amount is the Bill's estimate: a varying Bill's, not yet edited. */
  estimated: boolean;
}

/** What a Bill's row shows beyond what any Budget row does. */
export interface BillRowFacts {
  /**
   * What the replay has collected for it for next month, from its
   * projection's allowance (`cadenceAllowance`): what a Budget row says it
   * is setting aside for next month (#1037).
   */
  collectingAmount: number;
  /**
   * Its payments not posted yet that the user has edited
   * (`editedUpcomingPayments`), which a new schedule replaces.
   */
  editedUpcomingCount: number;
  /**
   * What it has set aside now: everything collected, less its posted
   * payments, and never below zero (#1340). What it has paid beyond that is
   * its `owedAmount`, which the Ledger's free money already takes off
   * (`availableLedgerMoney`) and later deposits repay.
   */
  heldAmount: number;
  /**
   * What it held when this month began, before this month's allowance
   * (`monthStartTracker`), which an edit's hint projects from
   * (`projectedFromAfterEdit`).
   */
  heldBeforeAmount: number;
  /**
   * What its hint and monthly target project from, from this month on: what
   * it still has of what it held when this month began
   * (`monthStartTracker`), plus what the month costs less than its schedule
   * says (`projectionStart`). Below zero when it owed.
   */
  projectedFromAmount: number;
  /**
   * What each month from this one on costs beyond the schedule, for the
   * payments the user changed (#1404), in cents: the projection counts it.
   * Absent when they changed none.
   */
  projectedChangesCents?: MonthChanges;
  nextPayment: BillPayment;
  /**
   * Its payments made or due since last month began, which an edit's hint
   * works out the month's cost from (`projectedFromAfterEdit`).
   */
  recentPayments: PaidDueDay[];
  /**
   * Its payments not posted yet, which the same hint counts as the edit would
   * leave them (`changesOnEdit`). Absent when none is written.
   */
  upcomingPayments?: BudgetLedgerTransaction[];
  /**
   * Its next payment would take the Ledger's cash below zero on its due
   * day, counting every transaction written up to then (the amber rule,
   * the owner's question 4). Being behind its pace alone never sets it.
   */
  overdraws: boolean;
}

/**
 * The Bill's first payment after `postedThrough`: a written one if there is
 * one, else the one `nextDueOn` names, at its period amount.
 */
function nextPaymentOf(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
): BillPayment & { writtenId: string | undefined } {
  const [written] = transactions
    .filter((tx) => isPaymentOf(tx, bill.id) && tx.date > postedThrough)
    .sort((a, b) => a.date.localeCompare(b.date));
  return written === undefined
    ? {
        amount: bill.periodAmount ?? 0,
        dueOn: bill.bill?.nextDueOn ?? postedThrough,
        estimated: bill.bill?.isFixed !== true,
        writtenId: undefined,
      }
    : {
        amount: written.amount,
        dueOn: written.date,
        estimated: written.estimated === true,
        writtenId: written.id,
      };
}

/**
 * Whether payment `paymentId`, due on `day`, takes the Ledger's cash below
 * zero: at the end of that day, counting every transaction dated through it,
 * the cash is below zero with the payment and not without it. A Ledger
 * already short for other reasons doesn't make every Bill amber.
 */
function paymentOverdraws(
  ledger: LedgerCashCaps,
  transactions: readonly BudgetLedgerTransaction[],
  paymentId: string,
  day: CalendarDay,
): boolean {
  const through = transactions.filter((tx) => tx.date <= day);
  const cashCents = (included: BudgetLedgerTransaction[]) =>
    dollarsToWholeCents(
      calculateLedgerBalance({ ledger, transactions: included }).cashBalance,
    );
  return (
    cashCents(through) < 0 &&
    cashCents(through.filter((tx) => tx.id !== paymentId)) >= 0
  );
}

/**
 * The row facts of `bill`, whose funding the replay worked out from the
 * posted transactions, in the month of `postedThrough`.
 */
export function billRowFacts(
  bill: FundedBudget,
  ledger: LedgerCashCaps | undefined,
  transactions: readonly BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
): BillRowFacts {
  const month = calendarDayMonth(postedThrough);
  const lastMonth = shiftIsoMonth(month, -1);
  const posted = postedTransactions(transactions, postedThrough);
  const payments = paidDueDays(posted).get(bill.id) ?? [];
  const spentCents = dollarsToWholeCents(
    budgetSpentAmounts(posted)[bill.id] ?? 0,
  );
  const heldCents = dollarsToWholeCents(bill.fundedAmount) - spentCents;
  const collectingCents = (bill.collected ?? [])
    .filter((collection) => collection.month === shiftIsoMonth(month, 1))
    .reduce((sum, { amount }) => sum + dollarsToWholeCents(amount), 0);
  const heldAtMonthStart = dollarsToWholeCents(bill.heldAtMonthStart ?? 0);
  const projected = projectionStart(
    bill,
    postedThrough,
    payments,
    heldAtMonthStart,
  );
  const { writtenId, ...nextPayment } = nextPaymentOf(
    bill,
    transactions,
    postedThrough,
  );
  const upcoming = upcomingPayments(bill, transactions, postedThrough);
  return {
    collectingAmount: collectingCents / 100,
    editedUpcomingCount: editedUpcomingPayments(
      bill,
      transactions,
      postedThrough,
    ).length,
    heldAmount: Math.max(0, heldCents) / 100,
    heldBeforeAmount: heldAtMonthStart / 100,
    ...changesOf(projected),
    projectedFromAmount: projected.held / 100,
    nextPayment,
    recentPayments: payments.filter(({ date, dueOn }) =>
      [date, dueOn].some((day) => calendarDayMonth(day) >= lastMonth),
    ),
    ...(upcoming.length > 0 ? { upcomingPayments: upcoming } : {}),
    overdraws:
      writtenId !== undefined &&
      ledger !== undefined &&
      paymentOverdraws(ledger, transactions, writtenId, nextPayment.dueOn),
  };
}

/** `billRowFacts` of each Bill among `budgets`, keyed by its id. */
export function billRowFactsById(
  budgets: readonly FundedBudget[],
  ledger: LedgerCashCaps | undefined,
  transactions: readonly BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
): Map<string, BillRowFacts> {
  return new Map(
    budgets
      .filter((budget) => budget.bill !== undefined)
      .map((bill) => [
        bill.id,
        billRowFacts(bill, ledger, transactions, postedThrough),
      ]),
  );
}
