import { billWarningHorizon } from "@/lib/bills/due-payments";
import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { isPosted } from "@/lib/ledgers/scheduled";
import type { SpendLedger } from "@/lib/ledgers/spend-outcome";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** A ledger as it stands, with the deposit to change or delete in it. */
export interface DepositLedger extends SpendLedger {
  /** The day transactions have posted by; a later one is scheduled. */
  postedThrough: CalendarDay;
}

export interface DepositChangeInput {
  ledger: DepositLedger;
  /** The deposit being edited or deleted. */
  depositId: string;
  /** Its new amount and date, or undefined for a deposit being deleted. */
  change?: { amount: number; date: CalendarDay };
}

/**
 * What the ledger's cash holds, in whole cents, at the end of today (keyed
 * by `postedThrough`) and of each later day in `days`, with `transactions`
 * all of its transactions: those dated by each day count.
 */
function cashOnDays(
  ledger: DepositLedger["ledger"],
  transactions: BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
  days: CalendarDay[],
): Map<CalendarDay, number> {
  return new Map(
    [postedThrough, ...days].map((day) => [
      day,
      dollarsToWholeCents(
        calculateLedgerBalance({
          ledger,
          transactions: transactions.filter((tx) => tx.date <= day),
        }).cashBalance,
      ),
    ]),
  );
}

/**
 * How far below zero changing or deleting a deposit takes the Ledger's cash
 * (#1264), or zero when it doesn't take it lower and below zero, as
 * `spendOutcome` says of a spend. The ledger is replayed as it stands and
 * again without the deposit, then with its new amount on its new day, and
 * the two are compared day by day from today on: today, then each later day
 * a scheduled transaction in either settles on, since cash only drops on a
 * day something is spent. So a lowered deposit, or one moved past a spend it
 * funded, warns of the deepest day it takes below zero, even one well after
 * it or with a deeper low elsewhere. Days before today are history, which,
 * as for a back-dated spend, isn't checked. A spend is checked only through
 * its own day for now (#1298). A Bill's payments after next month are left
 * out, since the deposits for them aren't in yet (`billWarningHorizon`). A cleared date or a blank amount
 * changes nothing yet. Worked in whole cents.
 */
export function depositChangeBelowZero({
  ledger,
  depositId,
  change,
}: DepositChangeInput): number {
  const horizon = billWarningHorizon(ledger.postedThrough);
  const all = [...ledger.posted, ...ledger.scheduled].filter(
    ({ billDueOn, date }) => billDueOn === undefined || date <= horizon,
  );
  const deposit = all.find((tx) => tx.id === depositId);
  if (deposit === undefined) return 0;
  const cents = change === undefined ? 0 : dollarsToWholeCents(change.amount);
  // A blank or zero amount is still being typed, and the form says so.
  if (change !== undefined && (!(cents > 0) || !isCalendarDay(change.date)))
    return 0;
  const others = all.filter((tx) => tx.id !== depositId);
  const changed =
    change === undefined
      ? others
      : [...others, { ...deposit, amount: cents / 100, date: change.date }];
  const { postedThrough } = ledger;
  const days = [
    ...new Set(
      [...all, ...changed]
        .map((tx) => tx.date)
        .filter((day) => !isPosted({ date: day }, postedThrough)),
    ),
  ];
  const before = cashOnDays(ledger.ledger, all, postedThrough, days);
  const after = cashOnDays(ledger.ledger, changed, postedThrough, days);
  return (
    Math.max(
      0,
      ...[...after].map(([day, cash]) =>
        cash < 0 && cash < (before.get(day) ?? 0) ? -cash : 0,
      ),
    ) / 100
  );
}
