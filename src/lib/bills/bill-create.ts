import {
  billPartOf,
  ledgerTransactionsIn,
  type NewBillInput,
  withPathWrites,
} from "@/lib/bills/bill-input";
import { duePaymentWrites } from "@/lib/bills/due-payments";
import { type CalendarDay, formatIsoTimestamp } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
} from "@/lib/firebase/schema/savings-goals";
import { nextOpenPriority } from "@/lib/goal-move";
import { nextDueDay } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";

/**
 * The user's data with a new Bill `id` added to ledger `ledgerId` (#1291):
 * a Budget record with a cadence and a `bill` part, last among the ledger's
 * open records, taking funding from `today` on like any new record. Its
 * "Already set aside" is its opening: money it holds from the Ledger's free
 * money, not a deposit. Its payments are written in the same change, through
 * the end of next month (`duePaymentWrites`), so they show at once.
 */
export function createBillIn(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  input: NewBillInput,
  today: CalendarDay,
  now: Date,
): StoredUserData {
  const storedGoals = data.budgetLedgerSavingsGoals?.[ledgerId] ?? {};
  const bill: BudgetLedgerSavingsGoal = {
    bill: billPartOf(input, nextDueDay(input.cadence, today)),
    cadence: input.cadence,
    closedPeriods: [],
    createdAt: today,
    // Same-day deposits recorded before it don't fund it (#1039).
    createdAtTime: formatIsoTimestamp(now),
    id,
    ledgerId,
    name: input.name,
    ...(input.setAside > 0 ? { openingAmount: input.setAside } : {}),
    periodAmount: input.periodAmount,
    priority: nextOpenPriority(storedGoals),
    purchases: [],
    refills: true,
  };
  const withBill = withPathWrites(data, {
    [`budgetLedgerSavingsGoals/${ledgerId}/${id}`]:
      budgetLedgerSavingsGoalToFirebase(bill),
  });
  const { ids, transactions } = ledgerTransactionsIn(withBill, ledgerId);
  return withPathWrites(
    withBill,
    duePaymentWrites(
      [bill],
      new Map([[ledgerId, transactions]]),
      new Map([[ledgerId, ids]]),
      today,
      now,
    ),
  );
}
