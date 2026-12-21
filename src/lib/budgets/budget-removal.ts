import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";

/**
 * The ids of the records some transaction names: spending from them, deposits
 * earmarked for them, transfers. A budget none names has had nothing spent
 * from it, so deleting it removes it as if it never existed (#1068), and
 * leaves no transaction naming a record that is gone.
 */
export function recordsNamedIn(
  transactions: readonly Pick<
    BudgetLedgerTransaction,
    "goalId" | "transferId" | "type"
  >[],
): Set<string> {
  return new Set(
    transactions.flatMap((tx) => {
      const link = goalLinkOf(tx);
      return link === undefined ? [] : [link.goalId];
    }),
  );
}
