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
    /** `gone`: nothing was saved, as the payment had been removed (#1338). */
    state: "failed" | "gone" | "saved" | "saving";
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
 * How the amount is saving, for the mark beside its input. Clearing the input
 * doesn't hide how the amount already sent fares. `savedEdit` is the save the
 * mark still shows as done, if any.
 */
export function billAmountSave(
  edit: BillAmountEdit | undefined,
  savedEdit?: number,
): FieldSave | undefined {
  const sent = edit?.sent;
  if (sent?.state === "saving") return { edit: sent.edit, state: "saving" };
  if (edit !== undefined && amountToSave(edit) !== undefined)
    return { edit: sent?.edit ?? 0, state: "pending" };
  if (sent?.state === "failed") return { edit: sent.edit, state: "failed" };
  return savedEdit === undefined
    ? undefined
    : { edit: savedEdit, state: "saved" };
}
