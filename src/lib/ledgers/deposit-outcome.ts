import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import {
  type CheckedLedger,
  daysTakenBelowZero,
  deepestBelowZero,
} from "@/lib/ledgers/cash-below-zero";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export interface DepositChangeInput {
  /** The ledger as it stands, with the deposit in it. */
  ledger: CheckedLedger;
  /** The deposit being edited or deleted, or the move back to cash deleted. */
  depositId: string;
  /** Its new amount and date, or undefined for one being deleted. */
  change?: { amount: number; date: CalendarDay };
}

/**
 * How far below zero changing or deleting a deposit takes the Ledger's cash
 * (#1264), or deleting a move back to cash (#1299): the deepest day it takes
 * lower and below zero (`daysTakenBelowZero`), between the ledger as it
 * stands and the ledger without it, or with its new amount on its new day.
 * So a lowered deposit, or one moved past a spend it funded, warns even of a
 * day well after it, or one that was already short. A cleared date or a blank
 * amount changes nothing yet. Worked in whole cents.
 */
export function depositChangeBelowZero({
  ledger: { ledger, posted, postedThrough, scheduled },
  depositId,
  change,
}: DepositChangeInput): number {
  const before = [...posted, ...scheduled];
  const deposit = before.find((tx) => tx.id === depositId);
  if (deposit === undefined) return 0;
  const cents = change === undefined ? 0 : dollarsToWholeCents(change.amount);
  // A blank or zero amount is still being typed, and the form says so.
  if (change !== undefined && (!(cents > 0) || !isCalendarDay(change.date)))
    return 0;
  const others = before.filter((tx) => tx.id !== depositId);
  const after =
    change === undefined
      ? others
      : [...others, { ...deposit, amount: cents / 100, date: change.date }];
  return deepestBelowZero(
    daysTakenBelowZero({ after, before, ledger, postedThrough }),
  );
}
