"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { CreditCardDialog } from "@/components/credit-cards/CreditCardDialog";
import type { CardBalancesState } from "@/components/credit-cards/CreditCardList";
import { CreditCardList } from "@/components/credit-cards/CreditCardList";
import { DeleteCreditCardDialog } from "@/components/credit-cards/DeleteCreditCardDialog";
import { DELETE_CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/DeleteCreditCardDialog.copy";
import {
  creditCardsQueryKey,
  useCreditCards,
  useDeleteCreditCard,
  useSaveCreditCard,
} from "@/hooks/use-credit-cards";
import { useIdempotentCreate } from "@/hooks/use-idempotent-create";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useReconciliationExpenses } from "@/hooks/use-reconciliation-expenses";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

export interface CreditCardSectionProps {
  /** Each card's latest balances (see `CreditCardList`). */
  balances?: CardBalancesState;
  /** This month's balances can be entered (see `CreditCardList`). */
  canUpdateBalance?: boolean;
  /** Opens this month's balances for a card; the page owns that dialog. */
  onUpdateBalance: (card: CreditCard) => void;
  /** The Primary account, which pays a card that names none (#1212). */
  primaryAccountId?: string;
  /** The cards with a balance recorded this month. */
  recordedCardIds?: ReadonlySet<string>;
  uid: string;
  /** The add dialog is open; its button is in the page's heading (#1079). */
  isAdding: boolean;
  onAddingChange: (open: boolean) => void;
}

/** The user's credit cards with their add, edit and delete dialogs. */
export function CreditCardSection({
  balances,
  canUpdateBalance = false,
  onUpdateBalance,
  primaryAccountId,
  recordedCardIds,
  uid,
  isAdding,
  onAddingChange,
}: CreditCardSectionProps) {
  const cardsQuery = useCreditCards(uid);
  const expensesQuery = useReconciliationExpenses(uid);
  // The accounts a card's statement is paid from or its charges held in.
  const { loadedAccounts } = useReconciliationAccounts(uid);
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
        accounts={loadedAccounts}
        balances={balances}
        canUpdateBalance={canUpdateBalance}
        cards={cardsQuery.creditCards}
        currentMonth={currentReconciliationMonth()}
        hasError={cardsQuery.error !== undefined}
        isLoading={cardsQuery.isLoading}
        onDeleteCard={setDeleting}
        onEditCard={setEditing}
        onUpdateBalance={onUpdateBalance}
        primaryAccountId={primaryAccountId}
        recordedCardIds={recordedCardIds}
      />
      <CreditCardDialog
        accounts={loadedAccounts}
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
        accounts={loadedAccounts}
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
