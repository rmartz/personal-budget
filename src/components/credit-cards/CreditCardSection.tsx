"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { CreditCardDialog } from "@/components/credit-cards/CreditCardDialog";
import { CreditCardList } from "@/components/credit-cards/CreditCardList";
import { DeleteCreditCardDialog } from "@/components/credit-cards/DeleteCreditCardDialog";
import { DELETE_CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/DeleteCreditCardDialog.copy";
import {
  creditCardsQueryKey,
  useCreditCards,
  useDeleteCreditCard,
  useSaveCreditCard,
} from "@/hooks/use-credit-cards";
import { useReconciliationExpenses } from "@/hooks/use-reconciliation-expenses";
import { useRecordKey } from "@/hooks/use-record-key";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { isUnclearFailure } from "@/lib/http/request-refused-error";

export interface CreditCardSectionProps {
  uid: string;
}

/** The user's credit cards with their add, edit and delete dialogs. */
export function CreditCardSection({ uid }: CreditCardSectionProps) {
  const cardsQuery = useCreditCards(uid);
  const expensesQuery = useReconciliationExpenses(uid);
  const queryClient = useQueryClient();
  const saveCard = useSaveCreditCard(uid);
  const deleteCard = useDeleteCreditCard(uid);
  const [isAdding, setIsAdding] = useState(false);
  // Every attempt to add a card sends the same key, so a retry can't add two.
  const newCardKey = useRecordKey();
  const [editing, setEditing] = useState<CreditCard>();
  const [deleting, setDeleting] = useState<CreditCard>();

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
        onAddCard={() => {
          setIsAdding(true);
        }}
        onDeleteCard={setDeleting}
        onEditCard={setEditing}
        showReplaceHint={expensesQuery.reconciliationExpenses.some(
          ({ cardId }) => cardId === undefined,
        )}
      />
      <CreditCardDialog
        open={isAdding}
        onOpenChange={(open) => {
          setIsAdding(open);
          if (open) return;
          // Closed after an add that may have been saved, the list shows
          // whether it was.
          if (saveCard.isError && isUnclearFailure(saveCard.error)) {
            void queryClient.invalidateQueries({
              queryKey: creditCardsQueryKey(uid),
            });
          }
          saveCard.reset();
          // It closes after an add too, so the next card gets a new key.
          newCardKey.renew();
        }}
        onSubmit={(input) =>
          saveCard.mutateAsync({ input, key: newCardKey.key })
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
