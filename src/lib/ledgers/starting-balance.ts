import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { orderKeyBetween } from "@/lib/ledgers/order-key";
import { toCents } from "@/lib/reconciliation/to-cents";

/** The description a starting balance is saved with (#849). */
export const STARTING_BALANCE_DESCRIPTION = "Starting balance";

/** The money a ledger starts with (#849), in dollars, and its day. */
export interface StartingMoney {
  /** Cash the ledger starts with. */
  startingCash?: number;
  /** Money it starts with already invested, earmarked for it. */
  startingInvested?: number;
  /** The day the starting balance is dated. */
  startedOn?: CalendarDay;
}

/**
 * The starting-balance deposit for a ledger's starting money (#849): one
 * deposit of the cash and invested money together, `kind: "startingBalance"`,
 * with the invested part as `investedAmount`, so the ledger's balance puts it
 * straight into investments past the cash cap. Undefined when there is no
 * money or no day. A new ledger has no other transactions, so it takes the
 * first order key.
 */
export function startingBalanceOf({
  startingCash = 0,
  startingInvested = 0,
  startedOn,
}: StartingMoney):
  Omit<BudgetLedgerTransaction, "id" | "ledgerId"> | undefined {
  const amount = toCents(startingCash + startingInvested);
  if (amount <= 0 || startedOn === undefined) return undefined;
  return {
    type: BudgetLedgerTransactionType.Deposit,
    date: startedOn,
    amount,
    description: STARTING_BALANCE_DESCRIPTION,
    createdAt: new Date(),
    order: orderKeyBetween(),
    kind: "startingBalance",
    ...(startingInvested > 0
      ? { investedAmount: toCents(startingInvested) }
      : {}),
  };
}

/** Whether a ledger's transactions already hold its starting balance. */
export function hasStartingBalance(
  transactions: readonly Pick<BudgetLedgerTransaction, "kind">[],
): boolean {
  return transactions.some((tx) => tx.kind === "startingBalance");
}
