"use client";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import { SpendOutcomeNote } from "@/components/spend-outcome/SpendOutcomeNote";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { belowZeroOutcome } from "@/lib/ledgers/spend-outcome";
import type { ClosedGoalPurchaseDelete } from "@/lib/transaction-delete";

/**
 * A closed goal's purchase: the one it closed on ("Record and close goal"),
 * or another, including any purchase of a goal closed by hand.
 */
export type ClosedGoalPurchase = "closing" | "other";

export interface DeleteTransactionDialogProps {
  /** The goal the transaction was a purchase for, when there is one. */
  goalName?: string;
  /**
   * Which purchase of its goal this is, when the goal is closed: the dialog
   * then asks what becomes of it. A goal closed on this purchase is reopened
   * or deleted; one closed otherwise is kept closed or reopened.
   */
  closedGoalPurchase?: ClosedGoalPurchase;
  /**
   * The Bill the transaction is a payment of (#1291): deleting it skips that
   * payment, and the Bill carries on.
   */
  billName?: string;
  /** Whether the transaction was a purchase for a goal since deleted. */
  isGoalDeleted?: boolean;
  /**
   * The goal a deposit is earmarked for (#981), when it is in this ledger:
   * deleting the deposit takes its funding from that goal, and asks nothing
   * about the goal itself.
   */
  earmarkGoalName?: string;
  /**
   * How far below zero deleting a deposit (#1264) or a move back to cash
   * (#1299) takes the Ledger's cash, when it does: the dialog warns of it but
   * still deletes.
   */
  belowZero?: number;
  open: boolean;
  /** Deletes the transaction, with what becomes of a closed goal. */
  onConfirm: (closedGoal?: ClosedGoalPurchaseDelete) => void;
  onOpenChange: (open: boolean) => void;
}

function descriptionOf(
  goalName: string | undefined,
  closedGoalPurchase: ClosedGoalPurchase | undefined,
  isGoalDeleted: boolean,
): string {
  if (goalName === undefined) {
    return isGoalDeleted
      ? COPY.deleteDeletedGoalPurchaseDescription
      : COPY.deleteConfirmDescription;
  }
  if (closedGoalPurchase === "closing")
    return COPY.deleteClosingPurchaseDescription(goalName);
  if (closedGoalPurchase === "other")
    return COPY.deleteClosedGoalPurchaseDescription(goalName);
  return COPY.deleteGoalPurchaseDescription(goalName);
}

/**
 * Confirms deleting a transaction, naming its goal when it has one, and
 * asking what becomes of that goal when it is closed.
 */
export function DeleteTransactionDialog({
  goalName,
  closedGoalPurchase,
  billName,
  isGoalDeleted = false,
  earmarkGoalName,
  belowZero = 0,
  open,
  onConfirm,
  onOpenChange,
}: DeleteTransactionDialogProps) {
  const asksAboutGoal =
    goalName !== undefined && closedGoalPurchase !== undefined;
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>
            {billName !== undefined
              ? COPY.skipBillPaymentTitle
              : COPY.deleteConfirmTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {billName !== undefined
              ? COPY.skipBillPaymentDescription({ name: billName })
              : earmarkGoalName !== undefined
                ? COPY.deleteEarmarkDescription(earmarkGoalName)
                : descriptionOf(goalName, closedGoalPurchase, isGoalDeleted)}
          </AlertDialogDescription>
          {/* In the words the expense and deposit forms use (#1264). */}
          {belowZero > 0 && (
            <div className="mt-3">
              <SpendOutcomeNote outcome={belowZeroOutcome(belowZero)} />
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialogClose>{COPY.deleteCancelButton}</AlertDialogClose>
            {asksAboutGoal && closedGoalPurchase === "other" && (
              <Button
                variant="outline"
                onClick={() => {
                  onConfirm("keep-closed");
                }}
              >
                {COPY.deleteKeepGoalClosedButton}
              </Button>
            )}
            {asksAboutGoal && (
              <Button
                variant={
                  closedGoalPurchase === "closing" ? "outline" : "default"
                }
                onClick={() => {
                  onConfirm("reopen");
                }}
              >
                {COPY.deleteReopenGoalButton}
              </Button>
            )}
            {asksAboutGoal && closedGoalPurchase === "closing" && (
              <Button
                variant="destructive"
                onClick={() => {
                  onConfirm("delete-goal");
                }}
              >
                {COPY.deleteGoalButton}
              </Button>
            )}
            {!asksAboutGoal && (
              <Button
                variant="destructive"
                onClick={() => {
                  onConfirm();
                }}
              >
                {billName !== undefined
                  ? COPY.skipBillPaymentButton
                  : COPY.deleteConfirmButton}
              </Button>
            )}
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  );
}
