import { type CalendarDay, earliestTodayCalendarDay } from "@/lib/calendar-day";
import { parseIsoTimestamp } from "@/lib/dates";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";

/**
 * When each cash and holding balance was entered (#1210), and the calendar day
 * of each cash one (#1352).
 */
export interface BalanceEntryTimes {
  cash: Record<string, Date>;
  /** Only balances whose day is known: a Bill is held when in doubt. */
  cashDays: Record<string, CalendarDay>;
  holdings: Record<string, Date>;
}

/**
 * Each entered balance's entry time, by id. A balance saved before these
 * were stored counts from the month's last write (`updatedAt`): a trade
 * recorded after that can't be in it, as entering it would have moved that
 * time on. A month with neither counts every trade as in its balances.
 *
 * A cash balance's day is the user's own, as stored. Without it, it is the
 * earliest day its entry time could have been anywhere, so a Bill it may not
 * have paid stays held. The month's last write gives no day: it can be later
 * than the entry, which would count Bills as paid too soon. A balance from
 * before entry times is an accepted exception: `keepLegacyEntryTimes` may have
 * stored that write as its time, which can't be told from a real one.
 */
export function balanceEntryTimes(
  stored:
    | Pick<
        Reconciliation,
        | "accountBalances"
        | "accountBalancesEnteredOn"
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
    cashDays: Object.fromEntries(
      Object.keys(stored?.accountBalances ?? {}).flatMap((id) => {
        const at = stored?.accountBalancesUpdatedAt?.[id];
        const day =
          stored?.accountBalancesEnteredOn?.[id] ??
          (at === undefined ? undefined : earliestTodayCalendarDay(at));
        return day === undefined ? [] : [[id, day]];
      }),
    ),
    holdings: withFallback(
      stored?.holdingBalances,
      stored?.holdingBalancesUpdatedAt,
    ),
  };
}

// Later than any trade, so a balance typed but not yet saved includes them
// all, with room for the day math `tradesSinceCashEntered` does on it.
const TYPED_NOW = parseIsoTimestamp("9999-12-01T00:00:00.000Z");

/**
 * Each balance's entry time (cash or holding), with a balance edited on the
 * page but not yet saved counted as entered after every trade: the user
 * typed it from the bank as it is now, so a trade recorded earlier is in it.
 * `edited` lists those balances, one entered again unchanged among them.
 */
export function enteredWithEdits(
  enteredAt: Record<string, Date>,
  edited: readonly string[],
): Record<string, Date> {
  return edited.length === 0
    ? enteredAt
    : {
        ...enteredAt,
        ...Object.fromEntries(edited.map((id) => [id, TYPED_NOW])),
      };
}
