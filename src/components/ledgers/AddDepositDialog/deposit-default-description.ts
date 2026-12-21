import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * The edit dialog's `defaultDescription` for a transaction (#1015): a plain
 * deposit left blank saves as "Deposit". An expense keeps a required
 * description, and so does a moved goal's transfer in, whose description
 * says where the funding came from.
 */
export function depositDefaultDescriptionFor(
  tx: Pick<BudgetLedgerTransaction, "type" | "transferId">,
): { defaultDescription?: string } {
  return tx.type === BudgetLedgerTransactionType.Deposit &&
    tx.transferId === undefined
    ? { defaultDescription: ADD_DEPOSIT_DIALOG_COPY.defaultDescription }
    : {};
}
