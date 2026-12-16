import type { MonthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { closeEndedMonths } from "@/server/data/close-months";
import { type DerivedMonth, deriveLiveMonth } from "@/server/data/live-month";

export type { DerivedMonth } from "@/server/data/live-month";

/**
 * A month (a validated `YYYY-MM` and its bounds) as the app shows it. It
 * first closes every month that has ended by `now` (`closeEndedMonths`).
 * An open month is worked out live from its inputs and today's setup
 * (`deriveLiveMonth`). A closed one keeps the outcome and posture it closed
 * with, so a later change to the setup never rewrites it, and it has no
 * posture preview. Its holdings and ledger figures are today's.
 */
export async function deriveMonth(
  uid: string,
  month: string,
  bounds: MonthBounds,
  now: Date,
): Promise<DerivedMonth> {
  await closeEndedMonths(uid, now);
  const { setup: _setup, ...live } = await deriveLiveMonth(uid, month, bounds);
  const closed = live.inputs?.closed;
  if (closed === undefined) return live;
  const { tradeByPosture: _preview, ...frozen } = live;
  return { ...frozen, outcome: closed.outcome, posture: closed.posture };
}
