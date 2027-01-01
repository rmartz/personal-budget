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
 * times its payments a year, over 12 (#1349).
 */
export function monthlyCost(cadence: Cadence, periodAmount: number): number {
  return steadyMonthlyCents(cadence, dollarsToWholeCents(periodAmount)) / 100;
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
  /**
   * The most collected in a month up to `untilMonth`, or without one in the
   * lasting months. This month's allowance when no amount lasts.
   */
  amount: number;
  /** The last month (`YYYY-MM`) at `amount`, when it changes after. */
  untilMonth?: string;
  /** The most collected in a month after `untilMonth`. */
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

// Allowances this close, in cents, are one amount to a hint. The steady amount
// drifts by cents: a week cadence's horizon moves, and a cap trims the
// month of a payment. Amounts further apart than this always round to
// different dollars.
const SAME_AMOUNT_CENTS = 100;

/** Whether a hint counts two amounts, in dollars, as one: under $1 apart. */
export function isSameHintAmount(amount: number, other: number): boolean {
  return (
    Math.abs(dollarsToWholeCents(amount) - dollarsToWholeCents(other)) <
    SAME_AMOUNT_CENTS
  );
}

const peakCents = (rows: readonly FundingMonth[]) =>
  Math.max(...rows.map(({ allowanceCents }) => allowanceCents));

const isOneAmount = (rows: readonly FundingMonth[]) =>
  peakCents(rows) -
    Math.min(...rows.map(({ allowanceCents }) => allowanceCents)) <
  SAME_AMOUNT_CENTS;

/**
 * Where `rows`' allowance settles at its lasting amount: the first row from
 * which every row is the same amount, give or take less than a dollar, or -1
 * when it doesn't hold that long.
 */
export function settledFrom(rows: readonly FundingMonth[]): number {
  let from = rows.length;
  while (from > 0 && isOneAmount(rows.slice(from - 1))) from -= 1;
  return rows.length - from >= SETTLED_MONTHS ? from : -1;
}

/**
 * The funding hint for a record holding `held` at the start of `month`: a
 * later amount only when it is the lasting one, never a dip around a
 * payment, and never "until" this month or over months at another
 * amount, when the lasting amount alone says it. Each amount is the most
 * collected in its months, since a cost rounds up. When no amount lasts, it is
 * this month's allowance alone, which can be far off (#1388).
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
  const settleAt = settledFrom(rows);
  if (settleAt === -1) return { amount: first.allowanceCents / 100 };
  const lasting = peakCents(rows.slice(settleAt));
  const before = rows.slice(0, settleAt);
  const until = before.at(-1);
  // "Until" only over months all at this month's amount: else the lasting
  // amount alone, as for a change from next month.
  if (until === undefined || until === first || !isOneAmount(before)) {
    return { amount: lasting / 100 };
  }
  const now = peakCents(before);
  return Math.abs(now - lasting) < SAME_AMOUNT_CENTS
    ? { amount: Math.max(now, lasting) / 100 }
    : { amount: now / 100, thenAmount: lasting / 100, untilMonth: until.month };
}
