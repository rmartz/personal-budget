/**
 * A record's funding month by month: the section 4a rule replayed forward
 * from what it holds now, assuming each month's allowance is collected and
 * each period spends its amount. Row hints ("$436.37 a month until Dec, then
 * $434.82") and projected warnings read it.
 */
import { shiftIsoMonth } from "@/lib/dates";
import type { Cadence } from "@/lib/schedule/cadence";
import { periodCountIn } from "@/lib/schedule/cadence";
import { allowanceCents, capCents } from "@/lib/schedule/funding";

/** One month of a funding projection, in whole cents. */
export interface FundingMonth {
  /** What the month collects, after the cap. */
  allowanceCents: number;
  /** What is left at the month's end, carried into the next. */
  carriedCents: number;
  /** What is held at the month's start, after its allowance. */
  heldCents: number;
  month: string;
  /** The period amount × the periods that start in the month. */
  needCents: number;
}

/**
 * `months` months of funding from `fromMonth` (`YYYY-MM`), holding
 * `heldCents` at its start. Each month collects its allowance, capped so
 * that what it holds never exceeds `cap`, then spends its periods. The cap
 * is the derived one (`capCents`) unless the record has a larger cap of its
 * own, as a Budget may.
 */
export function projectFunding(
  cadence: Cadence,
  periodCents: number,
  heldCents: number,
  fromMonth: string,
  months: number,
  cap: number = capCents(cadence, periodCents),
): FundingMonth[] {
  const rows: FundingMonth[] = [];
  let held = heldCents;
  for (let offset = 0; offset < months; offset += 1) {
    const month = shiftIsoMonth(fromMonth, offset);
    const allowance = Math.max(
      0,
      Math.min(allowanceCents(cadence, periodCents, held, month), cap - held),
    );
    const needCents = periodCountIn(cadence, month) * periodCents;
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
