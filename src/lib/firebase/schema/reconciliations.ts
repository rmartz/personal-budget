import { z } from "zod";

import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";
import { parseIsoTimestamp } from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type ClosedMonth,
  firebaseToClosedMonth,
} from "@/lib/firebase/schema/closed-months";

/**
 * A month's reconciliation inputs: the values entered on /reconcile, each saved
 * as it is entered. Stored at `users/{uid}/reconciliations/{YYYY-MM}`, one
 * record per month. Results are never stored: they are derived from these
 * inputs and the current setup (`deriveMonth`) until the month has ended, when
 * the server keeps it as fixed history in `closed` (see `ClosedMonth`).
 *
 * Every field is optional, so a partly entered month is a valid record and a
 * new field can be added without a migration. Keys the schema doesn't know,
 * such as the `savedAt` and `result` of months saved before inputs were saved
 * as entered, or the `expenseAmounts` of months from before Bills moved to
 * the Ledgers (#1291), are dropped on read.
 */

/**
 * A correction to whether a Bill payment counts as paid (#1352). Paid is for
 * good: money that has left stays gone. `paidOn` is the user's day they said so
 * and `accountId` the account that paid it then (#1384): a balance of that
 * account from before it may still have the money, so the cash stays held until
 * it is entered on that day or later (`outdatedAccountOf`). `true` is paid from
 * before these were kept, and holds nothing. Not paid says only that one
 * balance still had the money in it, the one of `accountId` entered on
 * `enteredOn`, so it lapses once that account's balance is entered on a later
 * day (and, if another account pays the Bill by then, that one's too).
 */
export const billPaidMarkSchema = z.union([
  z.literal(true),
  z
    .object({ accountId: z.string().min(1), paidOn: calendarDaySchema })
    .strict(),
  z
    .object({ accountId: z.string().min(1), enteredOn: calendarDaySchema })
    .strict(),
]);

export type BillPaidMark = z.infer<typeof billPaidMarkSchema>;

const amountsSchema = z.record(z.string(), z.number());

// Either balance is absent while the month is only partly entered.
const cardBalancesSchema = z.object({
  statementBalance: z.number().optional(),
  totalBalance: z.number().optional(),
});

const FirebaseReconciliationSchema = z.object({
  accountBalances: amountsSchema.optional(),
  // A day that can't be read counts as none, so it never hides the month.
  accountBalancesEnteredOn: z
    .record(z.string(), calendarDaySchema.optional().catch(undefined))
    .optional(),
  accountBalancesUpdatedAt: z.record(z.string(), z.iso.datetime()).optional(),
  alreadyInvestedThisMonth: z.number().optional(),
  cardBalances: z.record(z.string(), cardBalancesSchema).optional(),
  // Read by `firebaseToClosedMonth`.
  closed: z.unknown().optional(),
  holdingBalances: amountsSchema.optional(),
  holdingBalancesUpdatedAt: z.record(z.string(), z.iso.datetime()).optional(),
  // A mark that can't be read counts as none, as an entry day does.
  paidBillPayments: z
    .record(z.string(), billPaidMarkSchema.optional().catch(undefined))
    .optional(),
  updatedAt: z.iso.datetime().optional(),
});

/** Each entry time of a stored `{ [id]: ISO }` map, as a date. */
function parseEntryTimes(times: Record<string, string>): Record<string, Date> {
  return Object.fromEntries(
    Object.entries(times).map(([id, at]) => [id, parseIsoTimestamp(at)]),
  );
}

export type FirebaseReconciliation = z.infer<
  typeof FirebaseReconciliationSchema
>;

/** A credit card's balances for a month; money owed is positive. */
export type CardBalances = z.infer<typeof cardBalancesSchema>;

export interface Reconciliation {
  /** Entered cash-account balances, keyed by `ReconciliationAccount` id. */
  accountBalances: Record<string, number>;
  /**
   * The user's own calendar day each cash account's balance was last entered,
   * keyed by account id (#1352). A Bill payment dated before it counts as paid
   * from that balance, and the cash of one marked paid is freed by it (#1384).
   * One with no day goes by its entry time (`balanceEntryTimes`).
   */
  accountBalancesEnteredOn?: Record<string, CalendarDay | undefined>;
  /**
   * When each cash account's balance was last written, keyed by account id
   * (#1210). A trade recorded after its settlement account's time isn't in
   * that balance yet (`tradesSinceCashEntered`). An account with no time,
   * written before this was stored, counts from the month's `updatedAt`
   * instead (`balanceEntryTimes`).
   */
  accountBalancesUpdatedAt?: Record<string, Date>;
  /** Absent until entered; the engine counts that as nothing invested. */
  alreadyInvestedThisMonth?: number;
  /** Entered card balances, keyed by `CreditCard` id. */
  cardBalances: Record<string, CardBalances>;
  /** The month as it closed; absent while it is still open. */
  closed?: ClosedMonth;
  /**
   * The month has closed, but its snapshot can't be read (a shape this code
   * doesn't know). It stays closed and its inputs stay readable.
   */
  closedUnreadable?: true;
  /** Entered holding balances, keyed by `InvestmentAccount` id. */
  holdingBalances: Record<string, number>;
  /**
   * When each holding's balance was last written, keyed by holding id
   * (#1210). A trade of the holding recorded after it isn't in that balance
   * yet (`holdingsAfterRecorded`). A holding with no time counts from the
   * month's `updatedAt` instead.
   */
  holdingBalancesUpdatedAt?: Record<string, Date>;
  /** `YYYY-MM` */
  month: string;
  /**
   * The user's corrections to which Bill payments count as paid (#1352), by
   * transaction id. A payment with none, or whose correction has lapsed, goes
   * by the day its account's balance was entered (`countedBills`). One whose
   * payment was deleted, or moved to a day the month neither has nor holds,
   * does nothing.
   */
  paidBillPayments?: Record<string, BillPaidMark | undefined>;
  /** When an input was last written; absent on a record that predates it. */
  updatedAt?: Date;
}

// A snapshot that fails to read never hides the month's inputs, and the month
// still reads as closed, so it is never closed over or edited again.
function closedFields(
  month: string,
  data: unknown,
): Pick<Reconciliation, "closed" | "closedUnreadable"> {
  if (data === undefined) return {};
  const closed = readOrReport(`reconciliations/${month}/closed`, () =>
    firebaseToClosedMonth(data),
  );
  return closed === undefined ? { closedUnreadable: true } : { closed };
}

export function firebaseToReconciliation(
  month: string,
  data: unknown,
): Reconciliation {
  const parsed = FirebaseReconciliationSchema.parse(data);
  return {
    accountBalances: parsed.accountBalances ?? {},
    ...(parsed.accountBalancesEnteredOn !== undefined
      ? { accountBalancesEnteredOn: parsed.accountBalancesEnteredOn }
      : {}),
    ...(parsed.accountBalancesUpdatedAt !== undefined
      ? {
          accountBalancesUpdatedAt: parseEntryTimes(
            parsed.accountBalancesUpdatedAt,
          ),
        }
      : {}),
    ...(parsed.alreadyInvestedThisMonth !== undefined
      ? { alreadyInvestedThisMonth: parsed.alreadyInvestedThisMonth }
      : {}),
    cardBalances: parsed.cardBalances ?? {},
    ...closedFields(month, parsed.closed),
    holdingBalances: parsed.holdingBalances ?? {},
    ...(parsed.holdingBalancesUpdatedAt !== undefined
      ? {
          holdingBalancesUpdatedAt: parseEntryTimes(
            parsed.holdingBalancesUpdatedAt,
          ),
        }
      : {}),
    month,
    ...(parsed.paidBillPayments !== undefined
      ? { paidBillPayments: parsed.paidBillPayments }
      : {}),
    ...(parsed.updatedAt !== undefined
      ? { updatedAt: parseIsoTimestamp(parsed.updatedAt) }
      : {}),
  };
}
