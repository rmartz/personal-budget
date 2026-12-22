/** A budget's cap as the form shows it: blank for none (#1082). */
export function capText(budget: { targetAmount?: number } | undefined): string {
  return budget?.targetAmount === undefined ? "" : String(budget.targetAmount);
}

/** The cap typed in the form: `undefined` when left blank, for no cap (#1082). */
export function capFromText(text: string): number | undefined {
  return text.trim() === "" ? undefined : parseFloat(text);
}
