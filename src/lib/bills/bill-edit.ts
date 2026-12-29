import { type BillInput, billPartOf } from "@/lib/bills/bill-input";
import { isPaymentOf } from "@/lib/bills/bill-row";
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayNumber,
} from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isBill,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import { type Cadence, dueDaysBetween, nextDueDay } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

// Far enough ahead to see a yearly cadence's due days twice.
const SAME_SCHEDULE_DAYS = 800;

/**
 * Whether two cadences are the same schedule from `today` on: the same due
 * days, so an anchor moved by whole periods (the 15th of January to the
 * 15th of February) changes nothing and brings no skipped payment back.
 */
export function sameSchedule(
  a: Cadence | undefined,
  b: Cadence,
  today: CalendarDay,
): boolean {
  if (a === undefined) return false;
  const through = calendarDayFromNumber(
    calendarDayNumber(today) + SAME_SCHEDULE_DAYS,
  );
  const before = dueDaysBetween(a, today, through);
  const after = dueDaysBetween(b, today, through);
  return (
    before.length === after.length &&
    before.every((day, index) => day === after[index])
  );
}

/**
 * Whether `tx` is a payment of `bill` that hasn't posted by `today` and
 * still reads as the Bill wrote it: on its due day, at the Bill's amount,
 * and, on a varying Bill, still estimated. Only these follow an edit.
 */
function isRewritable(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
  today: CalendarDay,
): boolean {
  return (
    isPaymentOf(tx, bill.id) &&
    tx.date > today &&
    tx.date === tx.billDueOn &&
    tx.amount === bill.periodAmount &&
    (bill.bill?.isFixed === true || tx.estimated === true)
  );
}

/**
 * `bill`'s payments that haven't posted by `today` and that the user has
 * edited: a new schedule replaces them too, which its Edit dialog says.
 */
export function editedUpcomingPayments(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  today: CalendarDay,
): BudgetLedgerTransaction[] {
  return transactions.filter(
    (tx) =>
      isPaymentOf(tx, bill.id) &&
      tx.date > today &&
      !isRewritable(tx, bill, today),
  );
}

/** A payment as it would be stored, without its estimate mark. */
function withoutEstimate(
  tx: Omit<BudgetLedgerTransaction, "id">,
): Omit<BudgetLedgerTransaction, "id" | "ledgerId"> {
  const copy: Partial<BudgetLedgerTransaction> &
    Omit<BudgetLedgerTransaction, "id" | "ledgerId"> = { ...tx };
  delete copy.estimated;
  delete copy.ledgerId;
  return copy;
}

/** `bill` with `input` applied, due next on `nextDueOn`. */
function withBillEdit(
  bill: BudgetLedgerSavingsGoal,
  input: BillInput,
  nextDueOn: CalendarDay,
): BudgetLedgerSavingsGoal {
  return {
    ...bill,
    bill: billPartOf(input, nextDueOn),
    cadence: input.cadence,
    name: input.name,
    periodAmount: input.periodAmount,
  };
}

/**
 * The user's data with Bill `id` of ledger `ledgerId` edited as of `today`
 * (#1291, design section 2). Its amount and cadence apply from today on,
 * recorded in its `priorSettings` (`rewriteLedgerGoals`). Its payments that
 * haven't posted follow the edit: on the same schedule those the user
 * hasn't edited take the new amount and name in place, so a skipped
 * payment stays skipped; on a new schedule all of them are removed, edited
 * ones too, and its
 * `nextDueOn` moves to the new schedule's first due day from today, for the
 * server to write them from (`writeDueBills`, the one writer of payments).
 * Posted payments never change. `undefined` when the Bill is gone.
 */
export function editBillIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  input: BillInput,
  today: CalendarDay,
  /**
   * Leave the payments due on or before this day as they are: set to a
   * payment just edited, whose later payments alone follow it.
   */
  followingFrom: CalendarDay = today,
): StoredUserData | undefined {
  const storedGoals = data.budgetLedgerSavingsGoals?.[ledgerId] ?? {};
  if (storedGoals[id] === undefined) return undefined;
  const before = readOrReport(id, () =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, storedGoals[id]),
  );
  if (before?.bill === undefined || !isBill(before) || isGoalDeleted(before)) {
    return undefined;
  }
  const rescheduled = !sameSchedule(before.cadence, input.cadence, today);
  const nextDueOn = rescheduled
    ? // From today: a payment due today on the new schedule is still written,
      // under the one key a payment due today can have.
      nextDueDay(input.cadence, today)
    : before.bill.nextDueOn;
  const goals = rewriteLedgerGoals(
    storedGoals,
    ledgerId,
    (current) =>
      current.map((goal) =>
        goal.id === id ? withBillEdit(goal, input, nextDueOn) : goal,
      ),
    today,
  );
  if (goals === undefined) return undefined;
  const { transactions } = ledgerTransactionsIn(data, ledgerId);
  // A new schedule replaces every payment that hasn't posted, edited ones
  // too: they were for due days it no longer has.
  const followers = transactions.filter(
    (tx) =>
      tx.date > followingFrom &&
      (rescheduled
        ? isPaymentOf(tx, before.id) && tx.date > today
        : isRewritable(tx, before, today)),
  );
  const paymentWrites = Object.fromEntries(
    followers.map((tx) => {
      const { id: txId, ...stored } = tx;
      return [
        `budgetLedgerTransactions/${ledgerId}/${txId}`,
        rescheduled
          ? null
          : budgetLedgerTransactionToFirebase({
              ...withoutEstimate(stored),
              amount: input.periodAmount,
              description: input.name,
              ...(input.isFixed ? {} : { estimated: true }),
            }),
      ];
    }),
  );
  return withPathWrites(
    withPathWrites(data, {
      [`budgetLedgerSavingsGoals/${ledgerId}`]: goals,
    }),
    paymentWrites,
  );
}
