import { hasIsoMonthEndedEverywhere } from "@/lib/dates";
import { buildClosedMonth } from "@/lib/reconciliation/closed-month";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { storedEntries } from "@/lib/reconciliation/stored-entries";
import { deriveLiveMonth } from "@/server/data/live-month";
import {
  listOpenMonths,
  writeClosedMonth,
} from "@/server/data/reconciliations";

/**
 * Keeps every month that has ended in every timezone by `now` as fixed
 * history: each one with inputs and no `closed` snapshot yet is worked out
 * with today's setup and its snapshot written once (`writeClosedMonth`). Run
 * on every server read and write of a month, so a month closes the first
 * time the app is used after it ends. A month with no inputs is left alone:
 * there is nothing to keep.
 */
export async function closeEndedMonths(uid: string, now: Date): Promise<void> {
  const open = await listOpenMonths(uid);
  await Promise.all(
    open
      .filter(({ month }) => hasIsoMonthEndedEverywhere(month, now))
      .map(async (stored) => {
        const bounds = monthBounds(stored.month);
        if (!bounds) return;
        const live = await deriveLiveMonth(uid, stored.month, bounds);
        await writeClosedMonth(
          uid,
          stored.month,
          buildClosedMonth(
            {
              ...live.setup,
              entries: storedEntries(stored),
              holdings: live.holdings,
              outcome: live.outcome,
              posture: live.posture,
            },
            now,
          ),
        );
      }),
  );
}
