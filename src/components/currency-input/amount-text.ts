/**
 * A form that keeps its amount as text, to validate on submit, shows it in a
 * `CurrencyInput` through these two: "" is no amount, and any other text is
 * the number the input entered.
 */
export function amountFromText(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  const amount = Number(trimmed);
  return Number.isFinite(amount) ? amount : undefined;
}

export function textFromAmount(amount: number | undefined): string {
  return amount === undefined ? "" : amount.toString();
}
