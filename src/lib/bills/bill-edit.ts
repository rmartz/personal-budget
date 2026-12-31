import { type BillInput, billPartOf } from "@/lib/bills/bill-input";
import { changesOnEdit } from "@/lib/bills/edit-changes";
import { isPaymentOf } from "@/lib/bills/payment-of";
import { changeWrites, readsAsWritten } from "@/lib/bills/payment-records";
import { paidDueDays } from "@/lib/budgets/bill-payments";
import type { CalendarDay } from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isBill,
  isGoalDeleted,
} from "@/lib/firebase/schema/savings-goals";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";
import { nextDueDay, sameSchedule } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

/**
 * Whether `tx` is a payment of `bill` that hasn't posted by `today` and
 * still reads as the Bill wrote it (`readsAsWritten`). Only these follow an
 * edit.
 */
export function isRewritable(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal,
  today: CalendarDay,
): boolean {
  return (
    isPaymentOf(tx, bill.id) && tx.date > today && readsAsWritten(tx, bill)
  );
}

/** `bill`'s payments that haven't posted by `today`. */
export function upcomingPayments(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  today: CalendarDay,
): BudgetLedgerTransaction[] {
  return transactions.filter(
    (tx) => isPaymentOf(tx, bill.id) && tx.date > today,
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
  return upcomingPayments(bill, transactions, today).filter(
    (tx) => !isRewritable(tx, bill, today),
  );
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
 * ones too, and its `nextDueOn` moves to the new schedule's first due day
 * from today, for the server to write them from (`writeDueBills`, the one
 * writer of payments). Either way the record of what the user changed says so
 * from today, and what the payments left as they were cost (`changesOnEdit`).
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
  // Only the fields an edit changes, so a stored field this version doesn't
  // know is kept, as `paymentEditIn` does.
  const paymentWrites = Object.fromEntries(
    followers.flatMap((tx): [string, unknown][] => {
      const path = `budgetLedgerTransactions/${ledgerId}/${tx.id}`;
      return rescheduled
        ? [[path, null]]
        : [
            [`${path}/amount`, input.periodAmount],
            [`${path}/description`, input.name],
            [`${path}/estimated`, input.isFixed ? null : true],
          ];
    }),
  );
  return withPathWrites(
    withPathWrites(data, {
      [`budgetLedgerSavingsGoals/${ledgerId}`]: goals,
    }),
    {
      ...paymentWrites,
      ...changeWrites(
        before,
        changesOnEdit(
          before,
          withBillEdit(before, input, nextDueOn),
          {
            followers,
            isRescheduled: rescheduled,
            made:
              paidDueDays(transactions.filter(({ date }) => date <= today)).get(
                before.id,
              ) ?? [],
            upcoming: upcomingPayments(before, transactions, today),
          },
          today,
        ),
        today,
      ),
    },
  );
}
