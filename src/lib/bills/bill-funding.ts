/**
 * The funding figures a Bill's dialog and row show (#1291, design sections
 * 1a and 4a), always read from `projectFunding`, never from the steady
 * amount alone: the allowance can stay above it for months.
 */
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  type Cadence,
  capCents,
  type FundingMonth,
  projectFunding,
  proratedSetAsideCents,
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
 * March, then $100"). Only the first change is named.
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

/**
 * Where `rows`' allowance first changes from the first row's, in whole
 * dollars as the hint says it, or -1: a change in the cents alone isn't
 * one, or the hint would read "$436 until May, then $436".
 */
export function firstDollarChange(rows: readonly FundingMonth[]): number {
  const dollars = (row: FundingMonth) => Math.round(row.allowanceCents / 100);
  const [first] = rows;
  return first === undefined
    ? -1
    : rows.findIndex((row) => dollars(row) !== dollars(first));
}

/** The funding hint for a record holding `held` at the start of `month`. */
export function fundingHint(
  cadence: Cadence,
  periodAmount: number,
  held: number,
  month: string,
): FundingHint | undefined {
  const rows = fundingProjection(cadence, periodAmount, held, month);
  const [first] = rows;
  if (first === undefined) return undefined;
  const changeAt = firstDollarChange(rows);
  const last = rows[changeAt - 1];
  const next = rows[changeAt];
  return changeAt > 0 && last !== undefined && next !== undefined
    ? {
        amount: first.allowanceCents / 100,
        thenAmount: next.allowanceCents / 100,
        untilMonth: last.month,
      }
    : { amount: first.allowanceCents / 100 };
}
