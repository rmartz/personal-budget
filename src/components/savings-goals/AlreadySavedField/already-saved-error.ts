import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";

/**
 * Why `amount`, a goal's "Already saved" (#849), can't be saved, if it
 * can't: it may be no more than the goal's target. More than the ledger's
 * free money is allowed: the field warns of it (`AlreadySavedField`). An
 * empty or zero amount is fine: the goal starts with nothing set aside.
 */
export function alreadySavedError(
  amount: number | undefined,
  target: number,
): string | undefined {
  if (amount === undefined || amount <= 0) return undefined;
  return target > 0 && amount > target
    ? ALREADY_SAVED_FIELD_COPY.overTargetError
    : undefined;
}
