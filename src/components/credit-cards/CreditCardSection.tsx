"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { CreditCardDialog } from "@/components/credit-cards/CreditCardDialog";
import { CreditCardList } from "@/components/credit-cards/CreditCardList";
import { CREDIT_CARD_LIST_COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";
import { DeleteCreditCardDialog } from "@/components/credit-cards/DeleteCreditCardDialog";
import { DELETE_CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/DeleteCreditCardDialog.copy";
import { UpdateBalanceDialog } from "@/components/month-balances/UpdateBalanceDialog";
import {
  creditCardsQueryKey,
  useCreditCards,
  useDeleteCreditCard,
  useSaveCreditCard,
} from "@/hooks/use-credit-cards";
import { useIdempotentCreate } from "@/hooks/use-idempotent-create";
import { useReconciliationExpenses } from "@/hooks/use-reconciliation-expenses";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { useUpdateMonthBalance } from "@/hooks/use-update-month-balance";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  currentReconciliationMonth,
  formatReconciliationMonth,
} from "@/lib/reconciliation/reconciliation-month";

export interface CreditCardSectionProps {
  uid: string;
  /** The add dialog is open; its button is in the page's heading (#1079). */
  isAdding: boolean;
  onAddingChange: (open: boolean) => void;
}

/** The user's credit cards with their add, edit and delete dialogs. */
export function CreditCardSection({
  uid,
  isAdding,
  onAddingChange,
}: CreditCardSectionProps) {
  const cardsQuery = useCreditCards(uid);
  const expensesQuery = useReconciliationExpenses(uid);
  const queryClient = useQueryClient();
  const saveCard = useSaveCreditCard(uid);
  const deleteCard = useDeleteCreditCard(uid);
  const addCard = useIdempotentCreate({
    refresh: () =>
      void queryClient.invalidateQueries({
        queryKey: creditCardsQueryKey(uid),
      }),
    send: saveCard.mutateAsync,
  });
  const [editing, setEditing] = useState<CreditCard>();
  const [deleting, setDeleting] = useState<CreditCard>();
  const [updatingBalances, setUpdatingBalances] = useState<CreditCard>();
  const month = currentReconciliationMonth();
  // This month's stored balances, kept current as Reconcile writes them.
  const stored = useStoredReconciliation(uid, month);
  const updateMonthBalance = useUpdateMonthBalance(uid);
  const storedCard =
    updatingBalances && stored.data?.cardBalances[updatingBalances.id];

  const expensesKnown =
    !expensesQuery.isLoading && expensesQuery.error === undefined;
  const chargedExpenseNames = expensesKnown
    ? expensesQuery.reconciliationExpenses
        .filter((e) => deleting !== undefined && e.cardId === deleting.id)
        .map((e) => e.name)
    : undefined;

  return (
    <>
      <CreditCardList
        cards={cardsQuery.creditCards}
        hasError={cardsQuery.error !== undefined}
        isLoading={cardsQuery.isLoading}
        onDeleteCard={setDeleting}
        onEditCard={setEditing}
        onUpdateBalances={setUpdatingBalances}
      />
      {/* Opened once the month is read, so it starts from the stored values. */}
      {updatingBalances !== undefined && !stored.isLoading && (
        <UpdateBalanceDialog
          fields={[
            {
              amount: storedCard?.statementBalance,
              id: "statementBalance",
              label: CREDIT_CARD_LIST_COPY.statementBalanceLabel,
            },
            {
              amount: storedCard?.totalBalance,
              id: "totalBalance",
              label: CREDIT_CARD_LIST_COPY.totalBalanceLabel,
            },
          ]}
          month={formatReconciliationMonth(month)}
          name={updatingBalances.name}
          onClose={() => {
            setUpdatingBalances(undefined);
          }}
          onSubmit={(amounts) =>
            updateMonthBalance(month, {
              cardBalances: {
                [updatingBalances.id]: Object.fromEntries(
                  Object.entries(amounts).map(([id, amount]) => [
                    id,
                    amount ?? null,
                  ]),
                ),
              },
            })
          }
        />
      )}
      <CreditCardDialog
        mustRetry={addCard.mustRetry}
        open={isAdding}
        onOpenChange={(open) => {
          onAddingChange(open);
          if (!open) addCard.close();
        }}
        onSubmit={(input) =>
          addCard.create((key) => ({
            input: { ...input, createdMonth: currentReconciliationMonth() },
            key,
          }))
        }
      />
      <CreditCardDialog
        key={editing?.id ?? "none"}
        card={editing}
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditing(undefined);
        }}
        onSubmit={async (input) => {
          if (editing !== undefined) {
            await saveCard.mutateAsync({ id: editing.id, input });
          }
        }}
      />
      <DeleteCreditCardDialog
        cardName={deleting?.name ?? ""}
        chargedExpenseNames={chargedExpenseNames}
        deleteError={
          deleteCard.isError
            ? DELETE_CREDIT_CARD_DIALOG_COPY.deleteError
            : undefined
        }
        isDeleting={deleteCard.isPending}
        onConfirm={() => {
          if (deleting === undefined) return;
          deleteCard.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(undefined);
            },
          });
        }}
        onOpenChange={(open) => {
          if (!open && !deleteCard.isPending) {
            setDeleting(undefined);
            deleteCard.reset();
          }
        }}
        open={deleting !== undefined}
      />
    </>
  );
}
