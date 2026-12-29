import { billPartOf, type NewBillInput } from "@/lib/bills/bill-input";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { nextDueDay } from "@/lib/schedule";

/** What `createSavingsGoal` stores for a new Bill (#1291). */
export type NewBillRecord = Omit<
  BudgetLedgerSavingsGoal,
  | "closedPeriods"
  | "createdAt"
  | "createdAtTime"
  | "id"
  | "ledgerId"
  | "priority"
>;

/**
 * A new Bill's record: a Budget with a cadence and a `bill` part, first due
 * on its first due day on or after `today`. Its "Already set aside" is its
 * opening, money it holds from the Ledger's free money, not a deposit. Its
 * payments are written by the server (`writeDueBills`), never here.
 */
export function newBillRecord(
  input: NewBillInput,
  today: CalendarDay,
): NewBillRecord {
  return {
    bill: billPartOf(input, nextDueDay(input.cadence, today)),
    cadence: input.cadence,
    name: input.name,
    ...(input.setAside > 0 ? { openingAmount: input.setAside } : {}),
    periodAmount: input.periodAmount,
    purchases: [],
    refills: true,
  };
}
