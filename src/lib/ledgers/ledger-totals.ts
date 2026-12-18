import type { Ledger } from "@/lib/types";

/** What every ledger holds together, cash and invested. */
export function totalLedgerBalance(
  ledgers: Pick<Ledger, "cashBalance" | "investmentBalance">[],
): number {
  return ledgers.reduce(
    (sum, ledger) => sum + ledger.cashBalance + ledger.investmentBalance,
    0,
  );
}
