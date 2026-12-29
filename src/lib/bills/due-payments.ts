/**
 * Which Bill payments to write, ahead of their due days (#1291, design
 * section 2). Pure: `writeDueBills` reads the records and applies the writes.
 */
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isBudget,
  isGoalDeleted,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { orderKeyAtEndOfDay } from "@/lib/ledgers/transaction-order";
import { dueDaysBetween, nextDueDay } from "@/lib/schedule";

/** The key of a Bill's payment for one due day: written once, ever. */
export function billPaymentId(billId: string, dueOn: CalendarDay): string {
  return `${billId}_${dueOn}`;
}

/** The last day payments are written through: the end of next month. */
export function billHorizon(today: CalendarDay): CalendarDay {
  return lastCalendarDayOfIsoMonth(shiftIsoMonth(calendarDayMonth(today), 1));
}

/**
 * The multi-path update, relative to `users/{uid}`, that writes every Bill
 * payment due from its Bill's `nextDueOn` through the end of the month after
 * `today`, and moves each `nextDueOn` past that. Each payment is an expense
 * dated on its due day for the Bill's period amount, whose `goalId` names the
 * Bill, under its own key (`billPaymentId`): one already stored is left as
 * it is, so writing twice changes nothing. A varying Bill's payments are
 * estimated. A closed or deleted Bill writes nothing, and a due day before a
 * Bill was created is passed over. Empty when nothing is due.
 *
 * @param goals - Every ledger's records.
 * @param transactions - The transactions of each ledger, by ledger id.
 * @param storedIds - Every key stored under each ledger's transactions,
 *   read or not: a payment whose key holds a record that can't be read is
 *   left alone too, never written over.
 * @param now - When the payments are written: their `createdAt`.
 */
export function duePaymentWrites(
  goals: readonly BudgetLedgerSavingsGoal[],
  transactions: ReadonlyMap<string, readonly BudgetLedgerTransaction[]>,
  storedIds: ReadonlyMap<string, ReadonlySet<string>>,
  today: CalendarDay,
  now: Date,
): Record<string, unknown> {
  const horizon = billHorizon(today);
  const afterHorizon = firstCalendarDayOfMonth(
    shiftIsoMonth(calendarDayMonth(today), 2),
  );
  const writes: Record<string, unknown> = {};
  const placed = new Map<string, BudgetLedgerTransaction[]>();
  for (const goal of goals) {
    const { bill, cadence, periodAmount } = goal;
    if (
      bill === undefined ||
      cadence === undefined ||
      periodAmount === undefined ||
      !isBudget(goal) ||
      !isGoalOpen(goal) ||
      isGoalDeleted(goal) ||
      bill.nextDueOn > horizon
    )
      continue;
    const ledgerTransactions = placed.get(goal.ledgerId) ?? [
      ...(transactions.get(goal.ledgerId) ?? []),
    ];
    placed.set(goal.ledgerId, ledgerTransactions);
    for (const dueOn of dueDaysBetween(cadence, bill.nextDueOn, horizon)) {
      const id = billPaymentId(goal.id, dueOn);
      if (goal.createdAt !== undefined && dueOn < goal.createdAt) continue;
      if (storedIds.get(goal.ledgerId)?.has(id) === true) continue;
      const payment: BudgetLedgerTransaction = {
        amount: periodAmount,
        billDueOn: dueOn,
        createdAt: now,
        date: dueOn,
        description: goal.name,
        goalId: goal.id,
        id,
        ledgerId: goal.ledgerId,
        order: orderKeyAtEndOfDay(ledgerTransactions, dueOn),
        type: BudgetLedgerTransactionType.Expense,
        ...(bill.isFixed === true ? {} : { estimated: true }),
      };
      ledgerTransactions.push(payment);
      const { id: _id, ledgerId: _ledgerId, ...stored } = payment;
      writes[`budgetLedgerTransactions/${goal.ledgerId}/${id}`] =
        budgetLedgerTransactionToFirebase(stored);
    }
    writes[
      `budgetLedgerSavingsGoals/${goal.ledgerId}/${goal.id}/bill/nextDueOn`
    ] = nextDueDay(cadence, afterHorizon);
  }
  return writes;
}
