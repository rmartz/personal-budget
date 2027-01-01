import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * How much of a sale the Ledgers call for the cash nobody needs covers, down to
 * no sale (#1432). `freeCash` leaves the Ledgers' cash after the sale's own
 * Bill or expense, so what is left with the whole sale made is unallocated.
 * A gain the posture sells is cash too. Deposits scheduled for the Ledgers
 * don't come off it: they never cause a sale.
 */
export function saleCoveredByCash({
  freeCash,
  gainSold,
  sale,
}: {
  /** Cash left over before the trade; negative when short. */
  freeCash: number;
  /** What the posture sells of a gain. */
  gainSold: number;
  /** The sale still called for, as a positive amount. */
  sale: number;
}): number {
  return Math.max(0, toCents(Math.min(sale, freeCash + sale + gainSold)));
}
