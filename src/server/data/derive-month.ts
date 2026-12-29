import type { CalendarDay } from "@/lib/dates";
import type { MonthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { closeEndedMonths } from "@/server/data/close-months";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { type DerivedMonth, deriveLiveMonth } from "@/server/data/live-month";

/**
 * When a read of a month happens: `now` closes the months that have ended by
 * it, and the month's ledger figures count the transactions dated by
 * `postedThrough` (#1157): the browser's today for a read it sent, the
 * server's (`serverPostedThroughDay`) for an MCP read.
 */
export interface MonthReadClock {
  now: Date;
  postedThrough: CalendarDay;
}

/**
 * A month (a validated `YYYY-MM` and its bounds) as the app shows it. It
 * first writes the Bills' due payments (`writeDueBillsBeforeRead`, #1291)
 * and closes every month that has ended by `now` (`closeEndedMonths`).
 * An open month is worked out live from its inputs and today's setup
 * (`deriveLiveMonth`). A closed one keeps the outcome and posture it closed
 * with, so a later change to the setup never rewrites it, and it has no
 * posture preview. Its holdings and ledger figures are today's. A closed month
 * whose snapshot can't be read has no posture preview either, but its outcome
 * can only be worked out live.
 */
export async function deriveMonth(
  uid: string,
  month: string,
  bounds: MonthBounds,
  { now, postedThrough }: MonthReadClock,
): Promise<DerivedMonth> {
  await writeDueBillsBeforeRead(uid, now);
  await closeEndedMonths(uid, now);
  const live = await deriveLiveMonth(uid, month, bounds, postedThrough);
  const { hasCashAccounts, holdings, inputs, ledgerFigures } = live;
  const closed = inputs?.closed;
  const isLive = closed === undefined && inputs?.closedUnreadable !== true;
  return closed === undefined
    ? {
        hasCashAccounts,
        holdings,
        inputs,
        ledgerFigures,
        outcome: live.outcome,
        posture: live.posture,
        ...(isLive && live.tradeByPosture !== undefined
          ? { tradeByPosture: live.tradeByPosture }
          : {}),
      }
    : {
        hasCashAccounts,
        holdings,
        inputs,
        ledgerFigures,
        outcome: closed.outcome,
        posture: closed.posture,
      };
}
