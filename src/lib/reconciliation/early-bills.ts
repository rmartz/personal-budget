import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface CoverEarlyBillsInput {
  /** The transactions the figures count, with `covered` counted too. */
  countedWith: (
    covered: BudgetLedgerTransaction[],
  ) => BudgetLedgerTransaction[];
  /** The Bill payments from before the month its balances still hold. */
  early: BudgetLedgerTransaction[];
  ledgers: (LedgerCashCaps & { id: string })[];
}

/**
 * What each Ledger's cash covers of its early Bill payments on their due days
 * (#1360), earliest first, so a later Bill never takes what an early one is
 * paid from. `covered` has those parts as transactions, for the figures to
 * count. The rest is left out of them, so it can't make its Ledger sell.
 */
export function coverEarlyBills({
  countedWith,
  early,
  ledgers,
}: CoverEarlyBillsInput): {
  covered: BudgetLedgerTransaction[];
  /** By payment id, $0 for one its Ledger covers none of. */
  earlyBills: Record<string, number>;
} {
  const covered: BudgetLedgerTransaction[] = [];
  const earlyBills: Record<string, number> = {};
  for (const payment of early.toSorted(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  )) {
    const ledger = ledgers.find(({ id }) => id === payment.ledgerId);
    const amount =
      ledger === undefined
        ? 0
        : coveredOnDueDay(ledger, payment, countedWith(covered));
    earlyBills[payment.id] = amount;
    if (amount > 0) covered.push({ ...payment, amount });
  }
  return { covered, earlyBills };
}

/**
 * How much of a payment its Ledger pays without overspending or drawing on
 * what it already had invested. The day's deposits pay for it first, as in any
 * day's settling, even those that would go over the cash cap.
 */
function coveredOnDueDay(
  ledger: LedgerCashCaps,
  payment: BudgetLedgerTransaction,
  counted: BudgetLedgerTransaction[],
): number {
  const own = counted.filter(
    ({ date, ledgerId }) =>
      ledgerId === payment.ledgerId && date <= payment.date,
  );
  const balanceOf = (transactions: BudgetLedgerTransaction[]) =>
    calculateLedgerBalance({ ledger, transactions });
  const dayBefore = balanceOf(own.filter(({ date }) => date < payment.date));
  const without = balanceOf(own);
  const paid = balanceOf([...own, payment]);
  const overspent =
    Math.max(0, -paid.cashBalance) - Math.max(0, -without.cashBalance);
  const sold = Math.max(
    0,
    Math.min(dayBefore.investmentBalance, without.investmentBalance) -
      paid.investmentBalance,
  );
  return Math.max(0, toCents(payment.amount - overspent - sold));
}
