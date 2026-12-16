import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import {
  settingsInForceBefore,
  settingsInForceOn,
  withPriorSettings,
} from "@/lib/settings-history";

/**
 * A ledger's current cash cap (absent: no cap) with the caps it replaced, by
 * day.
 */
export interface LedgerCashCaps {
  cashCap?: number | undefined;
  priorSettings?: BudgetLedger["priorSettings"];
}

/**
 * The ledger's cash cap in force on `day`. The current cap applies from the
 * day it was set, that whole day included; `priorSettings` keeps, under the
 * day of each change, the cap in force before it. Every replay of a ledger's
 * balance settles each day with this, so changing the cap never re-splits
 * the days before the change.
 */
export function cashCapOn(
  ledger: LedgerCashCaps,
  day: CalendarDay,
): number | undefined {
  return settingsInForceOn(
    { cashCap: ledger.cashCap },
    ledger.priorSettings,
    day,
  ).cashCap;
}

/**
 * The ledger's cash cap in force at the end of the day before `day`, e.g. at
 * the end of a month given the next month's first day.
 */
export function cashCapBefore(
  ledger: LedgerCashCaps,
  day: CalendarDay,
): number | undefined {
  return settingsInForceBefore(
    { cashCap: ledger.cashCap },
    ledger.priorSettings,
    day,
  ).cashCap;
}

/**
 * A cash cap change dated before a change already recorded. Recording it
 * would put the caps out of order and rewrite days already settled.
 */
export class CashCapChangeOrderError extends Error {
  constructor(day: CalendarDay, latest: CalendarDay) {
    super(
      `A cash cap change on ${day} can't come before the change on ${latest}`,
    );
    this.name = "CashCapChangeOrderError";
  }
}

/**
 * The ledger as `after` says, recording in its `priorSettings` the cap
 * `before` had if `after` changes it on `day`. The new cap applies from that
 * day on; several changes on one day keep the cap from before the first.
 * Every write of a ledger's cash cap goes through this. Throws
 * `CashCapChangeOrderError` for a change dated before the latest recorded
 * one.
 */
export function withCashCapRecorded<T extends LedgerCashCaps>(
  before: LedgerCashCaps,
  after: T,
  day: CalendarDay,
): T & Pick<LedgerCashCaps, "priorSettings"> {
  if (before.cashCap === after.cashCap) return after;
  const latest = Object.keys(before.priorSettings ?? {})
    .sort()
    .at(-1);
  if (latest !== undefined && day < latest) {
    throw new CashCapChangeOrderError(day, latest);
  }
  return {
    ...after,
    priorSettings: withPriorSettings(
      after.priorSettings,
      { cashCap: before.cashCap },
      day,
    ),
  };
}
