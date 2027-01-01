/**
 * A record's funding month by month: the section 4a rule replayed forward
 * from what it holds now, assuming each month's allowance is collected and
 * each period spends its amount. Row hints ("$436.37 a month until Dec, then
 * $434.82") and projected warnings read it.
 */
import { shiftIsoMonth } from "@/lib/dates";
import type { Cadence } from "@/lib/schedule/cadence";
import {
  allowanceCents,
  capCents,
  type MonthChanges,
} from "@/lib/schedule/funding";
import { periodCountIn } from "@/lib/schedule/periods";

/** One month of a funding projection, in whole cents. */
export interface FundingMonth {
  /** What the month collects, after the cap. */
  allowanceCents: number;
  /** What is left at the month's end, carried into the next. */
  carriedCents: number;
  /** What is held at the month's start, after its allowance. */
  heldCents: number;
  month: string;
  /** The period amount × the periods that start in the month, and `changes`. */
  needCents: number;
}

/**
 * How far past its derived cap a record may go in the first month of
 * `changes`, for the payments changed to cost more: that month's own, and the
 * most any later ones add up to. Below zero in a month that costs less.
 */
export function capChangeCents([first = 0, ...later]: MonthChanges): number {
  let total = 0;
  let most = 0;
  for (const cents of later) {
    total += cents;
    most = Math.max(most, total);
  }
  return first + most;
}

/**
 * `months` months of funding from `fromMonth` (`YYYY-MM`), holding
 * `heldCents` at its start. Each month collects its allowance, capped so
 * that what it holds never exceeds the derived cap (`capCents`), then spends
 * its periods. `changes` is what each month costs beyond its schedule, from
 * `fromMonth` on, and moves the cap as much (`capChangeCents`).
 */
export function projectFunding(
  cadence: Cadence,
  periodCents: number,
  heldCents: number,
  fromMonth: string,
  months: number,
  changes: MonthChanges = [],
): FundingMonth[] {
  const rows: FundingMonth[] = [];
  const cap = capCents(cadence, periodCents);
  let held = heldCents;
  for (let offset = 0; offset < months; offset += 1) {
    const month = shiftIsoMonth(fromMonth, offset);
    const ahead = changes.slice(offset);
    const allowance = Math.max(
      0,
      Math.min(
        allowanceCents(cadence, periodCents, held, month, ahead),
        cap + capChangeCents(ahead) - held,
      ),
    );
    const needCents =
      periodCountIn(cadence, month) * periodCents + (ahead[0] ?? 0);
    const heldAfterAllowance = held + allowance;
    held = heldAfterAllowance - needCents;
    rows.push({
      allowanceCents: allowance,
      carriedCents: held,
      heldCents: heldAfterAllowance,
      month,
      needCents,
    });
  }
  return rows;
}
