import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";
import { currencyFormatter } from "@/lib/formatters";

/**
 * Why `amount`, a goal's "Already saved" (#849), can't be saved, if it
 * can't: it may be no more than the goal's target nor than the ledger's
 * free money (`freeMoney`), which the replay would cut it to anyway. An
 * empty or zero amount is fine: the goal starts with nothing set aside.
 */
export function alreadySavedError(
  amount: number | undefined,
  target: number,
  freeMoney: number,
): string | undefined {
  if (amount === undefined || amount <= 0) return undefined;
  if (amount > Math.max(0, freeMoney)) {
    return ALREADY_SAVED_FIELD_COPY.overFreeError(
      currencyFormatter.format(Math.max(0, freeMoney)),
    );
  }
  return target > 0 && amount > target
    ? ALREADY_SAVED_FIELD_COPY.overTargetError
    : undefined;
}
