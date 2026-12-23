import {
  earliestTodayCalendarDay,
  latestTodayCalendarDay,
} from "@/lib/calendar-day";
import { parseIsoTimestamp } from "@/lib/dates";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { tierAnchor } from "@/lib/reconciliation/account-slots";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type {
  AccountTrade,
  TradeShare,
} from "@/lib/reconciliation/trade-settlements";

/** One of the month's recorded trades, as its cash moves. */
export interface RecordedTradeCash {
  /** A buy (+) takes cash from its settlement account; a sale (−) adds it. */
  amount: number;
  /** When the trade was recorded. */
  createdAt: Date;
  /** The user's `YYYY-MM-DD` day of the trade. */
  date: string;
  /** The holding traded. */
  holdingId: string;
  /** Absent when its holding named no account. */
  settlementAccountId?: string;
}

// Where a trade that names no account (or one that is gone) settles: the
// account the recommended trade settles through when no holding names one,
// worked out from the entered balances (`calculateAccountTargets`).
const TRADE_ACCOUNT_TIERS = [
  ReconciliationAccountTier.LongTerm,
  ReconciliationAccountTier.Reserve,
  ReconciliationAccountTier.ShortTerm,
];

function tradeAccountOf(
  accounts: ReconciliationAccount[],
  accountBalances: Record<string, number | undefined>,
): string | undefined {
  for (const tier of TRADE_ACCOUNT_TIERS) {
    const anchor = tierAnchor(
      accounts.filter((a) => a.tier === tier),
      accountBalances,
    );
    if (anchor !== undefined) return anchor.id;
  }
  return undefined;
}

/**
 * Whether a balance entered at `enteredAt` doesn't include a trade yet: one
 * recorded after it, unless dated before the day it was entered anywhere on
 * Earth (a trade recorded after the fact is already in a balance entered
 * later), or one dated after that day everywhere, which hadn't happened yet
 * however early it was recorded. A balance with no entry time includes every
 * trade.
 */
function recordedSince(
  { createdAt, date }: Pick<RecordedTradeCash, "createdAt" | "date">,
  enteredAt: Date | undefined,
): boolean {
  if (enteredAt === undefined) return false;
  return (
    (createdAt.getTime() > enteredAt.getTime() &&
      date >= earliestTodayCalendarDay(enteredAt)) ||
    date > latestTodayCalendarDay(enteredAt)
  );
}

export interface TradesSinceCashEnteredInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  /** When each account's balance was last written, by account id. */
  cashEnteredAt: Record<string, Date>;
  /** The month's recorded trades. */
  trades: readonly RecordedTradeCash[];
}

/**
 * The month's recorded trades that the entered cash balances don't include
 * yet (#1210), each with the account it settles through: its own, or the
 * month's trade account when it names none that still exists. A trade counts
 * when it was recorded after that account's balance was last written, unless
 * it is dated before the day the balance was written anywhere on Earth: a
 * trade recorded after the fact is already in a balance entered later. An
 * account with no entry time, written before it was stored, includes every
 * trade.
 */
export function tradesSinceCashEntered({
  accountBalances,
  accounts,
  cashEnteredAt,
  trades,
}: TradesSinceCashEnteredInputs): TradeShare[] {
  const tradeAccount = tradeAccountOf(accounts, accountBalances);
  return trades.flatMap(({ amount, createdAt, date, settlementAccountId }) => {
    const accountId = accounts.some((a) => a.id === settlementAccountId)
      ? settlementAccountId
      : tradeAccount;
    if (
      accountId === undefined ||
      !recordedSince({ createdAt, date }, cashEnteredAt[accountId])
    ) {
      return [];
    }
    return [{ amount, settlementAccountId: accountId }];
  });
}

/**
 * The trades `tradesSinceCashEntered` found, summed by the account each
 * settled through in whole cents, in the accounts' order; an account they net
 * to nothing in is left out.
 */
export function recordedSettlementsOf(
  accounts: Pick<ReconciliationAccount, "id">[],
  shares: readonly TradeShare[],
): AccountTrade[] {
  return accounts.flatMap(({ id }) => {
    const cents = shares
      .filter(({ settlementAccountId }) => settlementAccountId === id)
      .reduce((sum, { amount }) => sum + dollarsToWholeCents(amount), 0);
    return cents === 0 ? [] : [{ accountId: id, amount: cents / 100 }];
  });
}

// Later than any trade, so a balance typed but not yet saved includes them
// all, with room for the day math `recordedSince` does on it.
const TYPED_NOW = parseIsoTimestamp("9999-12-01T00:00:00.000Z");

/**
 * Each balance's entry time (cash or holding), with a balance edited on the
 * page but not yet saved counted as entered after every trade: the user
 * typed it from the bank as it is now, so a trade recorded earlier is in it.
 */
export function enteredWithEdits(
  enteredAt: Record<string, Date>,
  stored: Record<string, number | undefined>,
  shown: Record<string, number | undefined>,
): Record<string, Date> {
  const edited = Object.keys({ ...stored, ...shown }).filter(
    (id) => stored[id] !== shown[id],
  );
  return edited.length === 0
    ? enteredAt
    : {
        ...enteredAt,
        ...Object.fromEntries(edited.map((id) => [id, TYPED_NOW])),
      };
}

/** A holding's trades recorded since its balance was entered, net (#1210). */
export interface RecordedHoldingTrade {
  /** A buy (+) added to the holding; a sale (−) took from it. */
  amount: number;
  holdingId: string;
}

/**
 * Each entered holding balance after the trades of it recorded since it was
 * entered (the same rule as `tradesSinceCashEntered`), never below 0, with
 * those trades by holding in whole cents. An estimated holding already counts
 * its trades (#1202), so only `enteredBalances` are touched.
 */
export function holdingsAfterRecorded(
  enteredBalances: Record<string, number | undefined>,
  holdingEnteredAt: Record<string, Date>,
  trades: readonly RecordedTradeCash[],
): {
  balances: Record<string, number | undefined>;
  recorded: RecordedHoldingTrade[];
} {
  const recorded = Object.keys(enteredBalances).flatMap((holdingId) => {
    const cents = trades
      .filter(
        (trade) =>
          trade.holdingId === holdingId &&
          recordedSince(trade, holdingEnteredAt[holdingId]),
      )
      .reduce((sum, { amount }) => sum + dollarsToWholeCents(amount), 0);
    return cents === 0 ? [] : [{ amount: cents / 100, holdingId }];
  });
  const balances = { ...enteredBalances };
  for (const { amount, holdingId } of recorded) {
    const cents =
      dollarsToWholeCents(balances[holdingId] ?? 0) +
      dollarsToWholeCents(amount);
    balances[holdingId] = Math.max(0, cents) / 100;
  }
  return { balances, recorded };
}

/** When each cash and holding balance was entered (#1210). */
export interface BalanceEntryTimes {
  cash: Record<string, Date>;
  holdings: Record<string, Date>;
}

/**
 * Each entered balance's entry time, by id. A balance saved before these
 * were stored counts from the month's last write (`updatedAt`): a trade
 * recorded after that can't be in it, as entering it would have moved that
 * time on. A month with neither counts every trade as in its balances.
 */
export function balanceEntryTimes(
  stored:
    | Pick<
        Reconciliation,
        | "accountBalances"
        | "accountBalancesUpdatedAt"
        | "holdingBalances"
        | "holdingBalancesUpdatedAt"
        | "updatedAt"
      >
    | undefined,
): BalanceEntryTimes {
  const updatedAt = stored?.updatedAt;
  const withFallback = (
    balances: Record<string, number> | undefined,
    times: Record<string, Date> | undefined,
  ): Record<string, Date> => ({
    ...(updatedAt === undefined
      ? {}
      : Object.fromEntries(
          Object.keys(balances ?? {}).map((id) => [id, updatedAt]),
        )),
    ...times,
  });
  return {
    cash: withFallback(
      stored?.accountBalances,
      stored?.accountBalancesUpdatedAt,
    ),
    holdings: withFallback(
      stored?.holdingBalances,
      stored?.holdingBalancesUpdatedAt,
    ),
  };
}
