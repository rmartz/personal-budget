/**
 * The smoothed monthly funding of a cadence (#1291, design section 4a): a
 * record collects the same steady amount each calendar month, and more only
 * when it is behind what its coming months need, spread evenly. Every amount
 * is in whole cents.
 */
import { shiftIsoMonth } from "@/lib/dates";
import { assertValidCadence, type Cadence } from "@/lib/schedule/cadence";
import { periodCountIn } from "@/lib/schedule/periods";

// A Gregorian year averages 365.2425 days, so 365.2425 / 7 / 12 = 20871/4800
// weeks a month.
const WEEKS_A_MONTH_NUMERATOR = 20_871;
const WEEKS_A_MONTH_DENOMINATOR = 4800;

// How far ahead the rule looks for a week cadence: 36 months covers the
// worst stretch of 5-week months found over a 400-year calendar.
const WEEK_HORIZON_MONTHS = 36;

// The most a week cadence may need to hold at the start of a month, before
// its allowance, to keep the steady amount enough through the worst stretch,
// in hundredths of a period. Rounded up from the 400-year worst cases
// (`schedule-tests/worst-cases.spec.ts`); every 3 weeks or more needs less,
// so the weekly figure bounds them too (checked there for 3, 4 and 6).
const WEEK_BUFFER_HUNDREDTHS: Record<number, number> = { 1: 121, 2: 109 };
const WIDE_WEEK_BUFFER_HUNDREDTHS = 121;

/** `numerator ÷ denominator`, rounded up to a whole number. */
function ceilDiv(numerator: number, denominator: number): number {
  return Math.ceil(numerator / denominator);
}

/**
 * What a record collects each month when it is on track: one period's amount
 * × periods a year ÷ 12, rounded up to the cent.
 */
export function steadyMonthlyCents(
  cadence: Cadence,
  periodCents: number,
): number {
  assertValidCadence(cadence);
  switch (cadence.unit) {
    case "month":
      return ceilDiv(periodCents, cadence.every);
    case "twiceMonthly":
      return 2 * periodCents;
    case "week":
      return ceilDiv(
        periodCents * WEEKS_A_MONTH_NUMERATOR,
        WEEKS_A_MONTH_DENOMINATOR * cadence.every,
      );
  }
}

/**
 * What each month costs beyond its schedule, in cents, from the month asked
 * about on: a payment changed to cost more, or below zero for one skipped
 * (#1404). Empty when every payment follows the schedule.
 */
export type MonthChanges = readonly number[];

/** How many months ahead the rule looks: H in section 4a. */
function horizonMonths(cadence: Cadence): number {
  switch (cadence.unit) {
    case "month":
      return cadence.every;
    case "twiceMonthly":
      return 1;
    case "week":
      return WEEK_HORIZON_MONTHS;
  }
}

/**
 * What the next k months need, for each k from 1 to the horizon: the period
 * amount × the periods that start in `month` through k − 1 months after it.
 */
function cumulativeNeedCents(
  cadence: Cadence,
  periodCents: number,
  month: string,
  changes: MonthChanges = [],
): number[] {
  const needs: number[] = [];
  let total = 0;
  for (let offset = 0; offset < horizonMonths(cadence); offset += 1) {
    total +=
      periodCountIn(cadence, shiftIsoMonth(month, offset)) * periodCents +
      (changes[offset] ?? 0);
    needs.push(total);
  }
  return needs;
}

/**
 * What a record collects for `month` (`YYYY-MM`), holding `heldCents` at its
 * start: the steady amount, or more when it is behind. For each k from 1 to
 * the horizon, what the next k months need beyond what is held, ÷ k and
 * rounded up; the allowance is the largest of those and the steady amount.
 * The caller caps it so that what is held plus the allowance never exceeds
 * `capCents`.
 */
export function allowanceCents(
  cadence: Cadence,
  periodCents: number,
  heldCents: number,
  month: string,
  changes: MonthChanges = [],
): number {
  const needs = cumulativeNeedCents(cadence, periodCents, month, changes);
  return needs.reduce(
    (largest, need, index) =>
      Math.max(largest, ceilDiv(need - heldCents, index + 1)),
    steadyMonthlyCents(cadence, periodCents),
  );
}

/**
 * The most a record may hold at the start of a month, after its allowance:
 * the largest buffer it may need plus its fullest month's need. Every N
 * months that is one payment; twice a month, two; weekly 6.21 periods, and
 * every 2 weeks 4.09.
 */
export function capCents(cadence: Cadence, periodCents: number): number {
  assertValidCadence(cadence);
  switch (cadence.unit) {
    case "month":
      return periodCents;
    case "twiceMonthly":
      return 2 * periodCents;
    case "week": {
      // The fullest month is 31 days, so it holds this many period starts.
      const fullestMonthPeriods = Math.ceil(31 / (7 * cadence.every));
      const buffer =
        WEEK_BUFFER_HUNDREDTHS[cadence.every] ?? WIDE_WEEK_BUFFER_HUNDREDTHS;
      return ceilDiv(periodCents * (100 * fullestMonthPeriods + buffer), 100);
    }
  }
}

/**
 * What a record would hold at the start of `month` (`YYYY-MM`) had it always
 * been on its steady schedule: the least it can hold and still collect only
 * the steady amount. The default for a new Bill's "Already set aside"
 * (design section 1a), before the caller caps it at the Ledger's free money.
 * Every N months that is the payment less the steady amounts still to come
 * ($300 for a $600 Bill due every 6 months, 3 months out); monthly it is $0.
 */
export function proratedSetAsideCents(
  cadence: Cadence,
  periodCents: number,
  month: string,
): number {
  const steady = steadyMonthlyCents(cadence, periodCents);
  const needs = cumulativeNeedCents(cadence, periodCents, month);
  return needs.reduce(
    (largest, need, index) => Math.max(largest, need - steady * (index + 1)),
    0,
  );
}
