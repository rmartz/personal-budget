import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";

/** One Bill payment's amount being edited on /reconcile (#1291). */
export interface BillAmountEdit {
  payment: LedgerBillPayment;
  /** The amount last sent to be saved, until the figures show it. */
  sent?: {
    amount: number;
    /** Tells one save from the next. */
    edit: number;
    state: "failed" | "saved" | "saving";
  };
  /** What was typed since; its amount is undefined while the input is blank. */
  typed?: { amount: number | undefined };
}

/** The amount typed and not sent yet, if it is one a payment can have. */
export function amountToSave({ typed }: BillAmountEdit): number | undefined {
  return typed?.amount !== undefined && typed.amount > 0
    ? typed.amount
    : undefined;
}

/** What the input shows: undefined when blank. */
export function shownAmount({
  sent,
  typed,
}: BillAmountEdit): number | undefined {
  return typed === undefined ? sent?.amount : typed.amount;
}

/**
 * How the edit is saving, for the mark beside its input. Clearing the input
 * doesn't hide how the amount already sent fares.
 */
export function billAmountSave(edit: BillAmountEdit): FieldSave | undefined {
  const { sent } = edit;
  if (sent?.state !== "saving" && amountToSave(edit) !== undefined)
    return { edit: sent?.edit ?? 0, state: "pending" };
  return sent === undefined
    ? undefined
    : { edit: sent.edit, state: sent.state };
}
