import { CURRENCY_INPUT_COPY } from "@/components/currency-input/CurrencyInput/CurrencyInput.copy";
import { formatAmountDigits, formatCurrency } from "@/lib/formatters";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * A `CurrencyInput`'s text away from focus: thousands separators and always
 * two decimal places, rounded with `toCents` like the reconciliation figures,
 * so a stored amount with more decimals reads the same here as in the results.
 * A negative amount carries its own `$`, after its sign ("−$1,250.00"), as
 * every other figure does (#1301).
 */
export function formatAmount(amount: number | undefined): string {
  if (amount === undefined) return "";
  const cents = toCents(amount) + 0;
  return cents < 0 ? formatCurrency(cents) : formatAmountDigits(cents);
}

/**
 * Whether the text has its own `$`, after its sign, so the fixed one hides:
 * an amount away from focus, or one pasted with either minus sign.
 */
export function hasOwnPrefix(text: string): boolean {
  return (
    ["-", "\u2212"].includes(text.charAt(0)) &&
    text[1] === CURRENCY_INPUT_COPY.prefix
  );
}

/** While focused: the plain number, for editing. */
export function plainAmount(amount: number | undefined): string {
  // In cents, so a stored amount with more decimals (from the API, or float
  // dust) is still editable rather than refused as a third decimal digit.
  return amount === undefined ? "" : toCents(amount).toString();
}
