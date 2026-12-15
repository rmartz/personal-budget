"use client";

import { useState } from "react";

import {
  DeleteTransactionDialog,
  EditTransactionDialog,
  type EditTransactionInput,
} from "@/components/ledger-transactions";
import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";

import type { PurchaseEntry } from "./GoalPurchaseRow";
import {
  GoalPurchaseSummary,
  type GoalPurchaseSummaryProps,
} from "./GoalPurchaseSummary";

interface PurchaseSelection {
  purchase: SavingsGoalPurchase & { transactionId: string };
  entry: PurchaseEntry;
}

export interface GoalPurchaseHistoryProps extends Omit<
  GoalPurchaseSummaryProps,
  "onDeletePurchase" | "onEditPurchase"
> {
  goalName: string;
  /** Deletes a purchase's ledger expense, and the purchase with it. */
  onDeletePurchase: (transactionId: string) => Promise<void>;
  /** Saves a purchase's ledger expense; the purchase follows it. */
  onEditPurchase: (
    transactionId: string,
    data: EditTransactionInput,
  ) => Promise<void>;
}

/** A purchase without a ledger expense can't be changed from here. */
function toSelection(
  purchase: SavingsGoalPurchase,
  entry: PurchaseEntry,
): PurchaseSelection | undefined {
  const { transactionId } = purchase;
  return transactionId === undefined
    ? undefined
    : { purchase: { ...purchase, transactionId }, entry };
}

/**
 * A goal's figures and purchases, where each purchase can be edited or
 * deleted. Both go through the purchase's ledger expense, so the goal and the
 * ledger always match.
 */
export function GoalPurchaseHistory({
  goalName,
  onDeletePurchase,
  onEditPurchase,
  ...summaryProps
}: GoalPurchaseHistoryProps) {
  const [editing, setEditing] = useState<PurchaseSelection | undefined>();
  const [deleting, setDeleting] = useState<PurchaseSelection | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  const handleEdit = async (data: EditTransactionInput) => {
    if (editing === undefined) return;
    setIsSaving(true);
    try {
      await onEditPurchase(editing.purchase.transactionId, data);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <GoalPurchaseSummary
        {...summaryProps}
        onDeletePurchase={(purchase, entry) => {
          setDeleting(toSelection(purchase, entry));
        }}
        onEditPurchase={(purchase, entry) => {
          setEditing(toSelection(purchase, entry));
        }}
      />
      {editing !== undefined && (
        <EditTransactionDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setEditing(undefined);
          }}
          onSubmit={handleEdit}
          isSubmitting={isSaving}
          // A purchase day is a local calendar day, as the form recorded it.
          initialDate={new Date(`${editing.purchase.date}T00:00:00`)}
          initialAmount={editing.purchase.amount}
          initialDescription={editing.entry.description}
          initialNotes={editing.entry.notes}
        />
      )}
      <DeleteTransactionDialog
        goalName={goalName}
        open={deleting !== undefined}
        onConfirm={() => {
          if (deleting !== undefined) {
            void onDeletePurchase(deleting.purchase.transactionId);
          }
          setDeleting(undefined);
        }}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
      />
    </>
  );
}
