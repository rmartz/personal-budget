"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { BillDeleteDialog } from "@/components/bills/BillDeleteDialog";
import {
  BILL_DETAIL_VIEW_COPY as COPY,
  BillDetailView,
} from "@/components/bills/BillDetailView";
import { BILLS_VIEW_COPY } from "@/components/bills/BillsView";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
import { DeleteTransactionDialog } from "@/components/ledger-transactions";
import { EditLedgerTransactionDialog } from "@/components/ledger-transactions/EditLedgerTransactionDialog";
import { useAuth } from "@/hooks/use-auth";
import { useBillPayments } from "@/hooks/use-bill-payments";
import { useBillActions, useBillHistory } from "@/hooks/use-bills";
import { useCreditCards } from "@/hooks/use-credit-cards";
import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";
import { useLedgers } from "@/hooks/use-ledgers";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import type { BillPaymentRecord } from "@/lib/bills/bill-entry";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

export default function BillDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const { error, history, isLoading } = useBillHistory(uid, id);
  const { deleteBill, editBill } = useBillActions(uid);
  const { loadedCards } = useCreditCards(uid);
  const { loadedAccounts } = useReconciliationAccounts(uid);
  // The Bill's Ledger, which an edit to a payment is checked against, as on
  // the Ledger's own page.
  const ledgerId = history?.bill.ledgerId ?? "";
  const { ledgers } = useLedgers(uid);
  const funded = useFundedSavingsGoals(uid, ledgerId);
  const { editPayment, isEditing, skipPayment } = useBillPayments(
    uid,
    ledgerId,
  );
  const [isEditingBill, setIsEditingBill] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  // From the confirmed delete until the Bills page opens.
  const [isLeaving, setIsLeaving] = useState(false);
  // The user may open another page before a delete finishes.
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const [editingPayment, setEditingPayment] = useState<
    BudgetLedgerTransaction | undefined
  >(undefined);
  const [skipping, setSkipping] = useState<BillPaymentRecord | undefined>(
    undefined,
  );

  if (authLoading || !user) return null;

  async function handleDelete(): Promise<void> {
    setIsDeleteOpen(false);
    setIsLeaving(true);
    try {
      await deleteBill(ledgerId, id);
      if (isMounted.current) router.replace("/bills");
    } catch {
      setIsLeaving(false);
      toast.error(BILLS_VIEW_COPY.deleteError);
    }
  }

  async function handleSkip(payment: BillPaymentRecord): Promise<void> {
    setSkipping(undefined);
    try {
      await skipPayment(payment.id);
    } catch {
      toast.error(COPY.skipError);
    }
  }

  function handleEditPayment(payment: BillPaymentRecord): void {
    const stored = [...funded.posted, ...funded.scheduled].find(
      (tx) => tx.id === payment.id,
    );
    if (stored === undefined) toast.error(COPY.paymentGoneError);
    setEditingPayment(stored);
  }

  const isLedgerRead = !funded.isLoading && funded.error === undefined;

  return (
    <>
      <BillDetailView
        accounts={loadedAccounts}
        cards={loadedCards}
        hasError={error !== undefined}
        hasLedgerError={funded.error !== undefined}
        // A Bill being deleted takes no more actions, and is never called
        // missing before the Bills page opens.
        history={isLeaving ? undefined : history}
        isLoading={isLoading || isLeaving}
        onDelete={() => {
          setIsDeleteOpen(true);
        }}
        onEdit={() => {
          setIsEditingBill(true);
        }}
        onEditPayment={isLedgerRead ? handleEditPayment : undefined}
        onSkipPayment={setSkipping}
      />
      {history !== undefined && isEditingBill && (
        <EditBillDialog
          accounts={loadedAccounts}
          bill={history.bill}
          cards={loadedCards}
          facts={history.facts}
          onOpenChange={setIsEditingBill}
          onSubmit={(input) => editBill(ledgerId, id, input)}
          open
        />
      )}
      <BillDeleteDialog
        open={isDeleteOpen}
        onConfirm={() => void handleDelete()}
        onOpenChange={setIsDeleteOpen}
      />
      {history !== undefined && editingPayment !== undefined && (
        <EditLedgerTransactionDialog
          transaction={editingPayment}
          isSubmitting={isEditing}
          onClose={() => {
            setEditingPayment(undefined);
          }}
          onSubmit={(data) => editPayment({ data, id: editingPayment.id })}
          outcomeInput={{
            // Only a Ledger read whole is checked, as on its page.
            ledger:
              funded.available === undefined
                ? undefined
                : ledgers.find((ledger) => ledger.id === ledgerId),
            posted: funded.posted,
            postedThrough: funded.postedThrough,
            records: funded.records,
            scheduled: funded.scheduled,
          }}
          shownRecords={funded.budgets}
        />
      )}
      {history !== undefined && (
        <DeleteTransactionDialog
          billName={history.bill.name}
          open={skipping !== undefined}
          onConfirm={() => {
            if (skipping !== undefined) void handleSkip(skipping);
          }}
          onOpenChange={(open) => {
            if (!open) setSkipping(undefined);
          }}
        />
      )}
    </>
  );
}
