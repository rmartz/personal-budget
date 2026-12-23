import { earliestTodayCalendarDay } from "@/lib/calendar-day";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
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
    const enteredAt =
      accountId === undefined ? undefined : cashEnteredAt[accountId];
    if (
      accountId === undefined ||
      enteredAt === undefined ||
      createdAt.getTime() <= enteredAt.getTime() ||
      date < earliestTodayCalendarDay(enteredAt)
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

// Later than any trade: a balance typed but not yet saved includes them all.
const TYPED_NOW = new Date(8.64e15);

/**
 * Each cash balance's entry time, with a balance edited on the page but not
 * yet saved counted as entered after every trade: the user typed it from the
 * bank as it is now, so a trade recorded earlier is in it.
 */
export function cashEnteredWithEdits(
  cashEnteredAt: Record<string, Date>,
  stored: Record<string, number | undefined>,
  shown: Record<string, number | undefined>,
): Record<string, Date> {
  const edited = Object.keys({ ...stored, ...shown }).filter(
    (id) => stored[id] !== shown[id],
  );
  return edited.length === 0
    ? cashEnteredAt
    : {
        ...cashEnteredAt,
        ...Object.fromEntries(edited.map((id) => [id, TYPED_NOW])),
      };
}
