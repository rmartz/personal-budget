import type { CalendarDay } from "@/lib/calendar-day";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { LedgerInvestedMonth } from "@/lib/reconciliation/ledger-invested-months";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import type { PastMonth } from "@/lib/reconciliation/past-months";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

/** The Ledgers' figures, and what is still scheduled for them (#1359). */
export interface LedgerCounts {
  /** What earlier months did to the Ledgers' investments (#1432). */
  earlierMonths: LedgerInvestedMonth[];
  ledgers: LedgerMonthFigures[];
  /**
   * What the deposits `ledgers` don't count yet will take by the month's end
   * (`ledgerCounts`).
   */
  scheduledDeposits: number;
  /** The part of `scheduledDeposits` that is to invest, over a cash cap. */
  scheduledToInvest: number;
}

/** The counts for balances entered before a deposit's date. */
export interface EarlierLedgerCounts extends LedgerCounts {
  /** The deposit's date: these are for balances entered before it. */
  before: CalendarDay;
}

/**
 * What a month's reconciliation takes from the ledgers, as one read. Its own
 * counts are for balances entered today; `enteredEarlier` has those for older
 * ones, by date, so the page can switch as a balance is typed.
 */
export interface LedgersInMonth extends LedgerCounts {
  /** The month's Bill payments, held or paid (`ledgerBillPayments`, #1291). */
  billPayments: LedgerBillPayment[];
  enteredEarlier?: EarlierLedgerCounts[];
  /** What was stored for the months before, from `KEPT_SINCE` (#1432). */
  pastMonths?: PastMonth[];
}

/**
 * The day the oldest of the month's cash balances was entered. A deposit
 * dated after it may not be in the accounts yet, and nothing says which one it
 * goes into, so it stays scheduled until every balance is newer (#1359).
 * Undefined with no balance, or one whose day isn't known.
 */
export function oldestEntryDay({
  accountBalances,
  accounts,
  cashEnteredOn = {},
}: Pick<
  ReconciliationInputs,
  "accountBalances" | "accounts" | "cashEnteredOn"
>): CalendarDay | undefined {
  const days = accounts
    .filter(({ id }) => accountBalances[id] !== undefined)
    .map(({ id }) => cashEnteredOn[id]);
  return days.includes(undefined) ? undefined : days.toSorted()[0];
}

/** The Ledgers' counts for balances whose oldest entry day is `enteredOn`. */
export function countsOnEntryDay(
  month: LedgersInMonth,
  enteredOn: CalendarDay | undefined,
): LedgerCounts {
  const earlier =
    enteredOn === undefined
      ? undefined
      : month.enteredEarlier?.find(({ before }) => enteredOn < before);
  const { earlierMonths, ledgers, scheduledDeposits, scheduledToInvest } =
    earlier ?? month;
  return { earlierMonths, ledgers, scheduledDeposits, scheduledToInvest };
}
