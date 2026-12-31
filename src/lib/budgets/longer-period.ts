/**
 * A monthly Budget whose amount the user thinks of by the quarter, half-year
 * or year (#1392). Only how it is entered and shown: the Budget is stored,
 * funded and capped by its monthly amount like any other, and what is typed
 * is kept beside it, so $1,000 a year still reads $1,000 and not $1,000.08.
 */
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export const LONGER_PERIOD_MONTHS = [3, 6, 12] as const;

/** An amount as entered, for a period of `months` months. */
export interface LongerPeriodAmount {
  amount: number;
  months: (typeof LONGER_PERIOD_MONTHS)[number];
}

/** What it collects a month, rounded up to the cent so it never falls short. */
export function monthlyAmountOf({
  amount,
  months,
}: LongerPeriodAmount): number {
  return Math.ceil(dollarsToWholeCents(amount) / months) / 100;
}

/**
 * What a monthly budget's amount is over `months`, from what was typed for its
 * own period. Rounded up, so it comes to the same monthly amount: changing
 * only the period changes nothing else.
 */
export function amountOverMonths(
  { amount, months: own }: { amount: number; months: number },
  months: number,
): number {
  return Math.ceil((dollarsToWholeCents(amount) * months) / own) / 100;
}

/**
 * The record's longer period, if its monthly amount is the one that period
 * comes to. The converters read and write it only through this, so a save
 * that changes one without the other (an edit of the monthly amount alone, a
 * tab on an older version) leaves a plain monthly Budget, never two amounts
 * that disagree.
 */
export function longerPeriodInStep({
  longerPeriod,
  monthlyAmount,
}: {
  longerPeriod?: LongerPeriodAmount | undefined;
  monthlyAmount?: number | undefined;
}): LongerPeriodAmount | undefined {
  return longerPeriod !== undefined &&
    monthlyAmount !== undefined &&
    dollarsToWholeCents(monthlyAmount) ===
      dollarsToWholeCents(monthlyAmountOf(longerPeriod))
    ? longerPeriod
    : undefined;
}
