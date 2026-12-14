import { toCents } from "./to-cents";

export interface CashGapInputs {
  /** Cash held, adjusted for any recommended trade already decided. */
  availableCash: number;
  /** The ledgers' cash portions; a negative total needs no cash set aside. */
  ledgerCash: number;
  reserveTarget: number;
  shortTermTarget: number;
}

/**
 * How much more cash reconciliation needs than there is: the short-term and
 * reserve targets plus the cash the ledgers hold, less the cash available.
 * Never below zero.
 */
export function calculateCashGap({
  availableCash,
  ledgerCash,
  reserveTarget,
  shortTermTarget,
}: CashGapInputs): number {
  const needed = shortTermTarget + reserveTarget + Math.max(0, ledgerCash);
  return Math.max(0, toCents(needed - availableCash));
}
