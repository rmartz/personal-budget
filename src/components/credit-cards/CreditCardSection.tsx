"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { CreditCardDialog } from "@/components/credit-cards/CreditCardDialog";
import { CreditCardList } from "@/components/credit-cards/CreditCardList";
import { CREDIT_CARD_LIST_COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";
import { DeleteCreditCardDialog } from "@/components/credit-cards/DeleteCreditCardDialog";
import { DELETE_CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/DeleteCreditCardDialog.copy";
import { MonthBalanceDialog } from "@/components/month-balance/MonthBalanceDialog";
import {
  creditCardsQueryKey,
  useCreditCards,
  useDeleteCreditCard,
  useSaveCreditCard,
} from "@/hooks/use-credit-cards";
import { useIdempotentCreate } from "@/hooks/use-idempotent-create";
import type { MonthBalances } from "@/hooks/use-month-balances";
import { useReconciliationExpenses } from "@/hooks/use-reconciliation-expenses";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

export interface CreditCardSectionProps {
  /** This month's balances, shared with the page's accounts. */
  monthBalances: MonthBalances;
  uid: string;
  /** The add dialog is open; its button is in the page's heading (#1079). */
  isAdding: boolean;
  onAddingChange: (open: boolean) => void;
}

/** The user's credit cards with their add, edit and delete dialogs. */
export function CreditCardSection({
  monthBalances,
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
  const [balanceCard, setBalanceCard] = useState<CreditCard>();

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
        canUpdateBalance={monthBalances.reconciliation !== undefined}
        cards={cardsQuery.creditCards}
        hasError={cardsQuery.error !== undefined}
        isLoading={cardsQuery.isLoading}
        onDeleteCard={setDeleting}
        onEditCard={setEditing}
        onUpdateBalance={setBalanceCard}
      />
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
      {balanceCard !== undefined && (
        <MonthBalanceDialog
          fields={[
            {
              amount:
                monthBalances.reconciliation?.cardBalances[balanceCard.id]
                  ?.statementBalance,
              key: "statementBalance",
              label: CREDIT_CARD_LIST_COPY.statementBalanceLabel,
            },
            {
              amount:
                monthBalances.reconciliation?.cardBalances[balanceCard.id]
                  ?.totalBalance,
              key: "totalBalance",
              label: CREDIT_CARD_LIST_COPY.totalBalanceLabel,
            },
          ]}
          month={monthBalances.month}
          onClose={() => {
            setBalanceCard(undefined);
          }}
          onSubmit={(changes) =>
            monthBalances.save({
              cardBalances: {
                [balanceCard.id]: {
                  ...("statementBalance" in changes
                    ? { statementBalance: changes["statementBalance"] ?? null }
                    : {}),
                  ...("totalBalance" in changes
                    ? { totalBalance: changes["totalBalance"] ?? null }
                    : {}),
                },
              },
            })
          }
          title={CREDIT_CARD_LIST_COPY.updateBalanceTitle(balanceCard.name)}
        />
      )}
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
