/**
 * The funding figures a Bill's dialog and row show (#1291, design sections
 * 1a and 4a). What it collects is always read from `projectFunding`, never
 * from the steady amount alone: the allowance can stay above it for months.
 * The steady amount is what it costs (`monthlyCost`).
 */
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  type Cadence,
  capCents,
  type FundingMonth,
  projectFunding,
  proratedSetAsideCents,
  steadyMonthlyCents,
} from "@/lib/schedule";

// How far ahead a hint looks for a change in the allowance: past a yearly
// Bill's next payment, and as far as a week cadence's horizon.
const HINT_MONTHS = 36;

/**
 * The most a Bill may hold (its derived cap, section 4a), in dollars: what
 * "Already set aside" can't pass, since the engine would never fund past it.
 */
export function billCapAmount(cadence: Cadence, periodAmount: number): number {
  return capCents(cadence, dollarsToWholeCents(periodAmount)) / 100;
}

/**
 * What a Bill costs a month on average, whatever it has set aside: its amount
 * times its payments a year, over 12. Undefined for a monthly Bill, whose
 * amount says it (#1349).
 */
export function monthlyCost(
  cadence: Cadence,
  periodAmount: number,
): number | undefined {
  return cadence.unit === "month" && cadence.every === 1
    ? undefined
    : steadyMonthlyCents(cadence, dollarsToWholeCents(periodAmount)) / 100;
}

/**
 * "Already set aside"'s default for a new Bill (section 1a): what it would
 * hold at the start of `month` had it always been on its steady schedule,
 * capped at the Ledger's free money and never below $0.
 */
export function defaultSetAside(
  cadence: Cadence,
  periodAmount: number,
  month: string,
  freeMoney: number,
): number {
  const prorated = proratedSetAsideCents(
    cadence,
    dollarsToWholeCents(periodAmount),
    month,
  );
  const free = Math.max(0, dollarsToWholeCents(freeMoney));
  return Math.min(prorated, free) / 100;
}

/**
 * What a record collects each month, as a row or dialog says it: the
 * allowance for `month`, and, when the projection changes it later, the
 * last month at that amount and the amount after it ("$160 a month until
 * March, then $100"). Only a lasting change is named (`settledFrom`).
 */
export interface FundingHint {
  /** The allowance for `month`. */
  amount: number;
  /** The last month (`YYYY-MM`) at `amount`, when it changes after. */
  untilMonth?: string;
  /** The allowance after `untilMonth`. */
  thenAmount?: number;
}

/** The projection a hint reads, from what the record holds now. */
export function fundingProjection(
  cadence: Cadence,
  periodAmount: number,
  held: number,
  month: string,
): FundingMonth[] {
  return projectFunding(
    cadence,
    dollarsToWholeCents(periodAmount),
    dollarsToWholeCents(held),
    month,
    HINT_MONTHS,
  );
}

// How long a projection's last amount must hold for it to be the lasting
// one: a year, so a dip around a payment never counts.
const SETTLED_MONTHS = 12;

/**
 * Where `rows`' allowance settles at its lasting amount: the first row from
 * which every row has the last row's amount, in whole dollars as the hint
 * says it, or -1 when it doesn't hold that long. A change in the cents alone
 * isn't one, or the hint would read "$436 until May, then $436".
 */
export function settledFrom(rows: readonly FundingMonth[]): number {
  const dollars = (row: FundingMonth) => Math.round(row.allowanceCents / 100);
  const last = rows.at(-1);
  if (last === undefined) return -1;
  let from = rows.length - 1;
  while (from > 0 && dollars(rows[from - 1] ?? last) === dollars(last)) {
    from -= 1;
  }
  return rows.length - from >= SETTLED_MONTHS ? from : -1;
}

/**
 * The funding hint for a record holding `held` at the start of `month`: a
 * later amount only when it is the lasting one, never a dip around a
 * payment, and never "until" this month or over months at another
 * amount, when the lasting amount alone says it.
 */
export function fundingHint(
  cadence: Cadence,
  periodAmount: number,
  held: number,
  month: string,
): FundingHint | undefined {
  const rows = fundingProjection(cadence, periodAmount, held, month);
  const [first] = rows;
  if (first === undefined) return undefined;
  const dollars = (row: FundingMonth) => Math.round(row.allowanceCents / 100);
  const settleAt = settledFrom(rows);
  const settled = rows[settleAt];
  if (settled === undefined || dollars(settled) === dollars(first)) {
    return { amount: first.allowanceCents / 100 };
  }
  const until = rows[settleAt - 1];
  // "Until" only over months all at this month's amount: else the lasting
  // amount alone, as for a change from next month.
  const steadyUntil = rows
    .slice(0, settleAt)
    .every((row) => dollars(row) === dollars(first));
  return until === undefined || until === first || !steadyUntil
    ? { amount: settled.allowanceCents / 100 }
    : {
        amount: first.allowanceCents / 100,
        thenAmount: settled.allowanceCents / 100,
        untilMonth: until.month,
      };
}
