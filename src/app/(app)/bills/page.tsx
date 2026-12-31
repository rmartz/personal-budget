"use client";

import { useState } from "react";
import { toast } from "sonner";

import { AddBillDialog } from "@/components/bills/AddBillDialog";
import { BillDeleteDialog } from "@/components/bills/BillDeleteDialog";
import { BILLS_VIEW_COPY, BillsView } from "@/components/bills/BillsView";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { useAuth } from "@/hooks/use-auth";
import { useBillActions, useBills } from "@/hooks/use-bills";
import { useCreditCards } from "@/hooks/use-credit-cards";
import { useLedgers } from "@/hooks/use-ledgers";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import type { BillEntry } from "@/lib/bills/bill-entry";

export default function BillsPage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const { bills, error, isLoading } = useBills(uid);
  const today = usePostedThroughDay();
  const { deleteBill, editBill } = useBillActions(uid);
  const { ledgers } = useLedgers(uid);
  const { loadedCards } = useCreditCards(uid);
  const { loadedAccounts } = useReconciliationAccounts(uid);
  // When the Add dialog opened, while it is open.
  const [addingSince, setAddingSince] = useState<Date | undefined>(undefined);
  const [editing, setEditing] = useState<BillEntry | undefined>(undefined);
  const [deleting, setDeleting] = useState<BillEntry | undefined>(undefined);

  if (authLoading || !user) return null;

  async function handleDelete({ bill }: BillEntry): Promise<void> {
    setDeleting(undefined);
    try {
      await deleteBill(bill.ledgerId, bill.id);
    } catch {
      toast.error(BILLS_VIEW_COPY.deleteError);
    }
  }

  return (
    <>
      <BillsView
        accounts={loadedAccounts}
        bills={bills}
        cards={loadedCards}
        hasError={error !== undefined}
        isLoading={isLoading}
        onAdd={
          ledgers.length > 0
            ? () => {
                setAddingSince(new Date());
              }
            : undefined
        }
        onDelete={setDeleting}
        onEdit={setEditing}
        today={today}
      />
      {addingSince !== undefined && (
        <AddBillDialog
          accounts={loadedAccounts}
          cards={loadedCards}
          ledgers={ledgers}
          onClose={() => {
            setAddingSince(undefined);
          }}
          openedAt={addingSince}
          uid={uid}
        />
      )}
      {editing !== undefined && (
        <EditBillDialog
          accounts={loadedAccounts}
          bill={editing.bill}
          cards={loadedCards}
          facts={editing.facts}
          onDelete={() => void handleDelete(editing)}
          onOpenChange={(open) => {
            if (!open) setEditing(undefined);
          }}
          onSubmit={(input) =>
            editBill(editing.bill.ledgerId, editing.bill.id, input)
          }
          open
        />
      )}
      <BillDeleteDialog
        open={deleting !== undefined}
        onConfirm={() => {
          if (deleting !== undefined) void handleDelete(deleting);
        }}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
      />
    </>
  );
}
