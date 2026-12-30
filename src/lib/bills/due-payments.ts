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

/**
 * Whether a Bill's due day is passed over, its payment never written: a day
 * before the Bill was created, or while it was closed. The replay leaves the
 * same days out of what the Bill collects (`cadenceAllowance`).
 */
export function isDueDayPassedOver(
  goal: Pick<BudgetLedgerSavingsGoal, "closedPeriods" | "createdAt">,
  dueOn: CalendarDay,
): boolean {
  return (
    (goal.createdAt !== undefined && dueOn < goal.createdAt) ||
    goal.closedPeriods.some(
      (period) => dueOn >= period.closedAt && dueOn < period.reopenedAt,
    )
  );
}

/**
 * Whether a record writes payments: an open Bill, not deleted. Its
 * `nextDueOn` moves only then, so `writeDueBills` looks at no other.
 */
export function writesPayments(goal: BudgetLedgerSavingsGoal): boolean {
  return (
    goal.bill !== undefined &&
    isBudget(goal) &&
    isGoalOpen(goal) &&
    !isGoalDeleted(goal)
  );
}

/**
 * The last day payments are written through: the end of the month after next.
 * Reconcile opens next month at the furthest (`latestReconciliationMonth`)
 * and holds cash for the month after the one it reconciles (`countedBills`).
 */
export function billHorizon(today: CalendarDay): CalendarDay {
  return lastCalendarDayOfIsoMonth(shiftIsoMonth(calendarDayMonth(today), 2));
}

/**
 * The last day a Ledger's amber warnings look at Bill payments: the end of
 * next month. Payments are written further ahead for Reconcile, well before
 * the deposits that will fund them are entered.
 */
export function billWarningHorizon(today: CalendarDay): CalendarDay {
  return lastCalendarDayOfIsoMonth(shiftIsoMonth(calendarDayMonth(today), 1));
}

/**
 * The multi-path update, relative to `users/{uid}`, that writes every Bill
 * payment due from its Bill's `nextDueOn` through `billHorizon`, and moves
 * each `nextDueOn` past that. Each payment is an expense dated on its due day
 * for the Bill's period amount, whose `goalId` names the Bill, under its own
 * key (`billPaymentId`): one already stored is left as it is, so writing
 * twice changes nothing. A varying Bill's payments are
 * estimated. A closed or deleted Bill writes nothing, and a due day before a
 * Bill was created, or while it was closed, is passed over. Empty when
 * nothing is due.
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
    shiftIsoMonth(calendarDayMonth(horizon), 1),
  );
  const writes: Record<string, unknown> = {};
  const placed = new Map<string, BudgetLedgerTransaction[]>();
  for (const goal of goals) {
    const { bill, cadence, periodAmount } = goal;
    if (
      bill === undefined ||
      cadence === undefined ||
      periodAmount === undefined ||
      !writesPayments(goal) ||
      bill.nextDueOn > horizon
    )
      continue;
    const ledgerTransactions = placed.get(goal.ledgerId) ?? [
      ...(transactions.get(goal.ledgerId) ?? []),
    ];
    placed.set(goal.ledgerId, ledgerTransactions);
    for (const dueOn of dueDaysBetween(cadence, bill.nextDueOn, horizon)) {
      const id = billPaymentId(goal.id, dueOn);
      if (isDueDayPassedOver(goal, dueOn)) continue;
      if (storedIds.get(goal.ledgerId)?.has(id) === true) continue;
      const stored: Omit<BudgetLedgerTransaction, "id" | "ledgerId"> = {
        amount: periodAmount,
        billDueOn: dueOn,
        createdAt: now,
        date: dueOn,
        description: goal.name,
        goalId: goal.id,
        order: orderKeyAtEndOfDay(ledgerTransactions, dueOn),
        type: BudgetLedgerTransactionType.Expense,
        ...(bill.isFixed === true ? {} : { estimated: true }),
      };
      ledgerTransactions.push({ ...stored, id, ledgerId: goal.ledgerId });
      writes[`budgetLedgerTransactions/${goal.ledgerId}/${id}`] =
        budgetLedgerTransactionToFirebase(stored);
    }
    writes[
      `budgetLedgerSavingsGoals/${goal.ledgerId}/${goal.id}/bill/nextDueOn`
    ] = nextDueDay(cadence, afterHorizon);
  }
  return writes;
}
