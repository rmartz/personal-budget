"use client";

import { useParams } from "next/navigation";
import { useState } from "react";

import { BillDetailView } from "@/components/bills/BillDetailView";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { useAuth } from "@/hooks/use-auth";
import { useBillActions, useBillHistory } from "@/hooks/use-bills";
import { useCreditCards } from "@/hooks/use-credit-cards";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";

export default function BillDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const { error, history, isLoading } = useBillHistory(uid, id);
  const { editBill } = useBillActions(uid);
  const { loadedCards } = useCreditCards(uid);
  const { loadedAccounts } = useReconciliationAccounts(uid);
  const [isEditing, setIsEditing] = useState(false);

  if (authLoading || !user) return null;

  return (
    <>
      <BillDetailView
        accounts={loadedAccounts}
        cards={loadedCards}
        hasError={error !== undefined}
        history={history}
        isLoading={isLoading}
        onEdit={() => {
          setIsEditing(true);
        }}
      />
      {history !== undefined && isEditing && (
        <EditBillDialog
          accounts={loadedAccounts}
          bill={history.bill}
          cards={loadedCards}
          facts={history.facts}
          onOpenChange={setIsEditing}
          onSubmit={(input) => editBill(history.bill.ledgerId, id, input)}
          open
        />
      )}
    </>
  );
}
