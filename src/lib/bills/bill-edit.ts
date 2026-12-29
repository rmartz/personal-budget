import {
  type BillInput,
  billPartOf,
  ledgerTransactionsIn,
  withPathWrites,
} from "@/lib/bills/bill-input";
import { isPaymentOf } from "@/lib/bills/bill-row";
import { duePaymentWrites } from "@/lib/bills/due-payments";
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
import { type Cadence, nextDueDay } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";

/** Whether two cadences are the same schedule. */
function sameSchedule(a: Cadence | undefined, b: Cadence): boolean {
  return (
    a?.unit === b.unit &&
    a.every === b.every &&
    a.anchorOn === b.anchorOn &&
    (a.unit === "twiceMonthly" ? a.secondDay : undefined) ===
      (b.unit === "twiceMonthly" ? b.secondDay : undefined)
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
 * haven't posted and that the user hasn't edited follow the edit: on the
 * same schedule they take the new amount and name in place, so a skipped
 * payment stays skipped; on a new schedule they are removed and the new
 * schedule's are written from tomorrow. Posted and edited payments never
 * change. `undefined` when the Bill is gone.
 */
export function editBillIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  input: BillInput,
  today: CalendarDay,
  now: Date,
): StoredUserData | undefined {
  const storedGoals = data.budgetLedgerSavingsGoals?.[ledgerId] ?? {};
  if (storedGoals[id] === undefined) return undefined;
  const before = readOrReport(id, () =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, storedGoals[id]),
  );
  if (before?.bill === undefined || !isBill(before) || isGoalDeleted(before)) {
    return undefined;
  }
  const rescheduled = !sameSchedule(before.cadence, input.cadence);
  const nextDueOn = rescheduled
    ? nextDueDay(
        input.cadence,
        calendarDayFromNumber(calendarDayNumber(today) + 1),
      )
    : before.bill.nextDueOn;
  const after = withBillEdit(before, input, nextDueOn);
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
  const followers = transactions.filter((tx) =>
    isRewritable(tx, before, today),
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
  const edited = withPathWrites(
    withPathWrites(data, {
      [`budgetLedgerSavingsGoals/${ledgerId}`]: goals,
    }),
    paymentWrites,
  );
  const left = ledgerTransactionsIn(edited, ledgerId);
  return withPathWrites(
    edited,
    duePaymentWrites(
      [after],
      new Map([[ledgerId, left.transactions]]),
      new Map([[ledgerId, left.ids]]),
      today,
      now,
    ),
  );
}
