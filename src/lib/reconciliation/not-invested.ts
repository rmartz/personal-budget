import { toCents } from "@/lib/reconciliation/to-cents";

export interface AlreadyInCash {
  /** How far investments are still behind once the smaller sale is made. */
  behind: number;
  /** The Ledgers' trades: a buy as given, a sale less what is in cash. */
  ledgerTrade: number;
  /** How much of the Ledgers' sale the accounts already hold. */
  saleAlreadyInCash: number;
}

/**
 * Takes what investments are behind off a sale the Ledgers call for, down to no
 * sale (#1368): that much of the Ledgers' money never reached the holdings or
 * was lost there, so selling for it would only leave more cash unallocated.
 * Only cash that would be left over after the whole sale can be there already.
 */
export function lessAlreadyInCash({
  behind,
  freeCash,
  ledgerTrade,
}: Pick<AlreadyInCash, "behind" | "ledgerTrade"> & {
  /** Cash left over before the trade; negative when short. */
  freeCash: number;
}): AlreadyInCash {
  const sale = Math.max(0, -ledgerTrade);
  const saleAlreadyInCash = Math.max(
    0,
    toCents(Math.min(behind, sale, freeCash + sale)),
  );
  return {
    behind: toCents(behind - saleAlreadyInCash),
    ledgerTrade: toCents(ledgerTrade + saleAlreadyInCash),
    saleAlreadyInCash,
  };
}

export interface NotInvestedInput {
  alreadyInvestedThisMonth: number;
  /** The month's trade. */
  amount: number;
  /** Cash left over before the trade; negative when short. */
  freeCash: number;
  ledgerTarget: number;
  margin: number;
  /** What the Bills due just outside the month still need (#1360). */
  nearbyBills: number;
  scheduledDeposits: number;
}

/**
 * What the Ledgers count as invested that the holdings still won't be worth
 * after the month's trade (#1368), as far as the cash goes once the Bills
 * due just outside the month and the scheduled deposits have theirs. It is the
 * Ledgers' money, so it isn't unallocated, but nothing is sold, moved or short
 * for it.
 */
export function notInvestedAfter({
  alreadyInvestedThisMonth,
  amount,
  freeCash,
  ledgerTarget,
  margin,
  nearbyBills,
  scheduledDeposits,
}: NotInvestedInput): number {
  const behind = ledgerTarget - margin - alreadyInvestedThisMonth - amount;
  const cashLeft = freeCash - amount - nearbyBills - scheduledDeposits;
  return Math.max(0, toCents(Math.min(behind, cashLeft)));
}
