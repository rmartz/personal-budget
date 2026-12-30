import type { CalendarDay } from "@/lib/calendar-day";
import type {
  LedgerBillPayment,
  NearbyBillPayment,
} from "@/lib/reconciliation/bill-payments";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

/** A Ledger's cash, by its id. */
export type LedgerCashFigures = Pick<
  LedgerMonthFigures,
  "cashBalance" | "ledgerId"
>;

/** What a Ledger has invested, by its id. */
export type LedgerInvestedFigures = Pick<
  LedgerMonthFigures,
  "investmentBalance" | "ledgerId"
>;

/** The Ledgers' figures, and what is still scheduled for them (#1359). */
export interface LedgerCounts {
  /**
   * The Bill payments from before the month that the balances still hold
   * (#1360), by id, each with what its Ledger's cash covers of it on its due
   * day. `ledgers` count that much as spent. Absent with none.
   */
  earlyBills?: Record<string, number>;
  ledgers: LedgerMonthFigures[];
  /**
   * What the scheduled deposits add to each Ledger's cash, by its id (#1360).
   * A Ledger they add none to isn't listed.
   */
  scheduledCash: Record<string, number>;
  /**
   * What the deposits `ledgers` don't count yet will take by the month's end
   * (`ledgerCounts`).
   */
  scheduledDeposits: number;
  /** The part of `scheduledDeposits` that is to invest, over a cash cap. */
  scheduledToInvest: number;
}

/** The counts for balances entered before a day. */
export interface EarlierLedgerCounts extends LedgerCounts {
  /**
   * These are for balances entered before this day: a deposit's date, or the
   * day after a Bill payment's from before the month.
   */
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
  /**
   * The Bill payments due around the month, which it may hold too
   * (`nearbyBillPayments`, #1360).
   */
  nearbyBillPayments: NearbyBillPayment[];
}

/**
 * The day the oldest of the month's cash balances was entered. A Bill payment
 * from before the month dated on it or later is held (`earlyBills`). A deposit
 * dated after it may not be in the accounts yet, and nothing says which one it
 * goes into, so the deposit stays scheduled until every balance is newer (#1359).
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
  const {
    earlyBills,
    ledgers,
    scheduledCash,
    scheduledDeposits,
    scheduledToInvest,
  } = earlier ?? month;
  return {
    ...(earlyBills !== undefined && { earlyBills }),
    ledgers,
    scheduledCash,
    scheduledDeposits,
    scheduledToInvest,
  };
}
