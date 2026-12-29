/**
 * What a Bill's row in a Ledger's Budgets & Goals shows (#1291, design
 * sections 4a and 6), from its replayed funding and the Ledger's
 * transactions, scheduled ones included.
 */
import { editedUpcomingPayments } from "@/lib/bills/bill-edit";
import { budgetSpentAmounts } from "@/lib/budgets/budget-figures";
import { passedOverCents } from "@/lib/budgets/cadence-allowance";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BudgetLedgerSavingsGoal,
  FundedBudget,
} from "@/lib/firebase/schema/savings-goals";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { postedTransactions } from "@/lib/ledgers/scheduled";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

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
  /** What it holds now: everything collected, less its posted payments. */
  heldAmount: number;
  /**
   * What its hint projects from, from this month on, as the replay does
   * (`cadenceAllowance`): what it held when this month began, before this
   * month's allowance (everything collected for earlier months, less what
   * it spent before this month), plus any due days this month passed over.
   * So an allowance not collected yet counts as coming, not as missing.
   */
  projectedFromAmount: number;
  nextPayment: BillPayment;
  /**
   * Its next payment would take the Ledger's cash below zero on its due
   * day, counting every transaction written up to then (the amber rule,
   * the owner's question 4). Being behind its pace alone never sets it.
   */
  overdraws: boolean;
}

/** Whether `tx` is a payment of the Bill `billId`. */
export function isPaymentOf(
  tx: Pick<BudgetLedgerTransaction, "billDueOn" | "goalId">,
  billId: string,
): boolean {
  return tx.billDueOn !== undefined && tx.goalId === billId;
}

/**
 * The Bill's first payment after `postedThrough`: a written one if there is
 * one, else the one `nextDueOn` names, at its period amount.
 */
function nextPaymentOf(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
): BillPayment & { written: boolean } {
  const [written] = transactions
    .filter((tx) => isPaymentOf(tx, bill.id) && tx.date > postedThrough)
    .sort((a, b) => a.date.localeCompare(b.date));
  return written === undefined
    ? {
        amount: bill.periodAmount ?? 0,
        dueOn: bill.bill?.nextDueOn ?? postedThrough,
        estimated: bill.bill?.isFixed !== true,
        written: false,
      }
    : {
        amount: written.amount,
        dueOn: written.date,
        estimated: written.estimated === true,
        written: true,
      };
}

/**
 * Whether the Ledger's cash is below zero at the end of `day`, counting
 * every transaction dated through it.
 */
function cashBelowZeroOn(
  ledger: LedgerCashCaps,
  transactions: readonly BudgetLedgerTransaction[],
  day: CalendarDay,
): boolean {
  const through = transactions.filter((tx) => tx.date <= day);
  return (
    dollarsToWholeCents(
      calculateLedgerBalance({ ledger, transactions: [...through] })
        .cashBalance,
    ) < 0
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
  const posted = postedTransactions(transactions, postedThrough);
  const spentCents = dollarsToWholeCents(
    budgetSpentAmounts(posted)[bill.id] ?? 0,
  );
  const heldCents = dollarsToWholeCents(bill.fundedAmount) - spentCents;
  // Earlier months' collections; an opening counts from the first month.
  const thisMonthOnCents = (bill.collected ?? [])
    .filter((collection) => collection.month >= month)
    .reduce((sum, c) => sum + dollarsToWholeCents(c.amount), 0);
  const spentBeforeCents = dollarsToWholeCents(
    budgetSpentAmounts(
      posted.filter((tx) => calendarDayMonth(tx.date) < month),
    )[bill.id] ?? 0,
  );
  const { written, ...nextPayment } = nextPaymentOf(
    bill,
    transactions,
    postedThrough,
  );
  return {
    collectingAmount:
      (bill.collected ?? [])
        .filter((collection) => collection.month > month)
        .reduce((sum, c) => sum + dollarsToWholeCents(c.amount), 0) / 100,
    editedUpcomingCount: editedUpcomingPayments(
      bill,
      transactions,
      postedThrough,
    ).length,
    heldAmount: heldCents / 100,
    projectedFromAmount:
      (dollarsToWholeCents(bill.fundedAmount) -
        thisMonthOnCents -
        spentBeforeCents +
        passedOverCents(bill, postedThrough)) /
      100,
    nextPayment,
    overdraws:
      written &&
      ledger !== undefined &&
      cashBelowZeroOn(ledger, transactions, nextPayment.dueOn),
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
