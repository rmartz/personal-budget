/**
 * A live Bill's payment in a Ledger's history (#1291): deleting it skips
 * that one payment, so its delete button and dialog say Skip. One test, so
 * the two always agree.
 */
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow/LedgerTransactionRow";

/**
 * The name of the Bill whose payment `row` is, when deleting it skips the
 * payment: a deleted Bill's payment has no next payment to carry on with.
 */
export function billPaymentToSkip(
  row: Pick<LedgerTransactionRowData, "billDueOn" | "goalLink"> | undefined,
): string | undefined {
  const link = row?.goalLink;
  return link !== undefined &&
    row?.billDueOn !== undefined &&
    !link.isGoalDeleted
    ? link.goalName
    : undefined;
}
