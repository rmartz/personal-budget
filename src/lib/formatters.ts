import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

// Every amount is formatted here, and the formatters stay private to this
// module: `Intl.NumberFormat` writes a negative amount with a hyphen, so an
// amount always goes through one of the functions below, which write a true
// minus sign (U+2212). A formatter made elsewhere is ESLint-blocked
// (`no-restricted-syntax`, eslint-rules/restrictions.ts).
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const signedCurrencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero",
});

/**
 * A USD amount with a true minus sign (U+2212) rather than a hyphen, so a
 * negative amount never breaks across lines between the sign and the "$".
 */
export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount).replace("-", "\u2212");
}

/**
 * A USD amount that always shows its sign, "+" or a true minus sign (U+2212),
 * except for zero, which shows none.
 */
export function formatSignedCurrency(amount: number): string {
  return signedCurrencyFormatter.format(amount).replace("-", "\u2212");
}

const amountDigitsFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

/**
 * A dollar amount with no currency symbol ("1,200.00"), for text shown beside a
 * separate `$`, such as a `CurrencyInput` away from focus. Show a negative
 * amount with `formatCurrency` instead, or its sign lands after the `$` (#1301).
 */
export function formatAmountDigits(amount: number): string {
  return amountDigitsFormatter.format(amount).replace("-", "\u2212");
}

// Date formatters live in `@/lib/dates`. This re-export is transitional
// (#804): it keeps an import in a file open PR #790 rewrites working, and goes
// once that import moves to `@/lib/dates`.
export { monthYearFormatter } from "@/lib/dates";

const wholeCurrencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 0,
  style: "currency",
});

/**
 * What an approximate amount stands for, which decides how it is rounded:
 * `"cost"` for money going out or owed, `"funds"` for money coming in or held.
 */
type ApproximateAmountKind = "cost" | "funds";

/**
 * `amount` in whole dollars, rounded so the user is never told they are
 * better off than they are: a cost up, funds down. It rounds from whole
 * cents, so float error never moves an exact dollar amount.
 */
export function roundToWholeDollars(
  amount: number,
  kind: ApproximateAmountKind,
): number {
  const dollars = dollarsToWholeCents(amount) / 100;
  // `+ 0` turns a -0 into 0, which would format as "-$0".
  return (kind === "cost" ? Math.ceil(dollars) : Math.floor(dollars)) + 0;
}

/**
 * A USD amount in whole dollars ("$435"), with a true minus sign (U+2212), for
 * an "about" figure that cents would make look exact. `kind` sets which way it
 * rounds (`roundToWholeDollars`).
 */
export function formatWholeCurrency(
  amount: number,
  kind: ApproximateAmountKind,
): string {
  return wholeCurrencyFormatter
    .format(roundToWholeDollars(amount, kind))
    .replace("-", "\u2212");
}

/** "1st", "2nd", "3rd", "4th" … "21st", "31st". */
export function formatOrdinal(day: number): string {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${String(day)}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[day % 10] ?? "th";
  return `${String(day)}${suffix}`;
}
